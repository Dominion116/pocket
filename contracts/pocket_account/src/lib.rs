#![no_std]
//! A child's wallet. The child and a parent each hold a passkey, and the wallet itself checks the rules.
//!
//! - The parent's passkey can approve anything.
//! - The child's passkey can pay approved payees within a daily limit, and can use the family contract.
//! - The child's passkey can do nothing while the wallet is frozen.
//!
//! Every rule is in `__check_auth`, which the network runs whenever something needs this wallet's approval.
use soroban_sdk::{
    auth::{Context, ContractContext, CustomAccountInterface},
    contract, contracterror, contractevent, contractimpl, contracttype,
    crypto::Hash,
    panic_with_error, symbol_short, Address, BytesN, Env, Symbol, TryFromVal, Vec,
};
use webauthn::{PasskeySignature, Problem};

const DAY: u64 = 86_400; // A day starts at midnight UTC.
const MAX_PAYEES: u32 = 50; // The list is read on every payment, so it has to stay small.
const LEDGERS_A_DAY: u32 = 17_280;
const KEEP_FOR: u32 = 90 * LEDGERS_A_DAY;
const RENEW_BELOW: u32 = 60 * LEDGERS_A_DAY;

const DEPOSIT: &str = "deposit_goal";
/// These are the only family functions that a child can approve alone.
const CHILD_FUNCTIONS: [&str; 5] = ["submit_chore", "create_goal", DEPOSIT, "withdraw_goal", "complete_lesson"];

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    BadAuthenticatorData = 1,
    NotVerified = 2,
    WrongChallenge = 3,
    /// The wallet is frozen, so the child cannot use it.
    Frozen = 4,
    /// Only a parent can approve this kind of action.
    NeedsParent = 5,
    /// The payee is not on the approved list.
    NewPayee = 6,
    /// The payment would take the child past the daily limit.
    OverLimit = 7,
    /// The child and the parent have to use different passkeys.
    SameKey = 8,
    /// A key has to be an uncompressed public key, which starts with the number 4.
    BadKey = 9,
    NegativeLimit = 10,
    TooManyPayees = 11,
}

impl From<Problem> for Error {
    fn from(problem: Problem) -> Self {
        match problem {
            Problem::BadAuthenticatorData => Error::BadAuthenticatorData,
            Problem::NotVerified => Error::NotVerified,
            Problem::WrongChallenge => Error::WrongChallenge,
        }
    }
}

/// Says who approved, and holds their signature. `Both` is for a request that the child made and the parent agreed to.
#[contracttype]
#[derive(Clone)]
pub enum Approval {
    Child(PasskeySignature),
    Parent(PasskeySignature),
    Both(PasskeySignature, PasskeySignature),
}

/// Everything the app needs to show a wallet.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Wallet {
    pub child_signer: BytesN<65>,
    pub parent_signer: BytesN<65>,
    /// The only currency that a child can spend alone.
    pub token: Address,
    /// The family contract. Until it is set, a child can only make payments.
    pub family: Option<Address>,
    pub daily_limit: i128,
    pub spent_today: i128,
    pub payees: Vec<Address>,
    pub frozen: bool,
}

#[contracttype]
enum Key {
    ChildSigner,
    ParentSigner,
    Token,
    Family,
    DailyLimit,
    Spent,
    Payees,
    Frozen,
}

#[contracttype]
struct Spent {
    day: u64,
    amount: i128,
}

#[contractevent]
pub struct LimitChanged {
    pub daily_limit: i128,
}
#[contractevent]
pub struct PayeeAllowed {
    #[topic]
    pub payee: Address,
}
#[contractevent]
pub struct PayeeRemoved {
    #[topic]
    pub payee: Address,
}
#[contractevent]
pub struct FreezeChanged {
    pub frozen: bool,
}
#[contractevent]
pub struct ChildKeyChanged {
    pub child_signer: BytesN<65>,
}
#[contractevent]
pub struct FamilyChanged {
    #[topic]
    pub family: Address,
}

#[contract]
pub struct PocketAccount;

#[contractimpl]
impl PocketAccount {
    pub fn __constructor(env: Env, child_signer: BytesN<65>, parent_signer: BytesN<65>, token: Address, daily_limit: i128, family: Option<Address>) {
        check_key(&env, &parent_signer);
        let store = env.storage().instance();
        store.set(&Key::ParentSigner, &parent_signer);
        save_child_key(&env, &child_signer);
        save_limit(&env, daily_limit);
        store.set(&Key::Token, &token);
        if let Some(family) = family {
            store.set(&Key::Family, &family);
        }
        renew(&env);
    }

    pub fn wallet(env: Env) -> Wallet {
        let store = env.storage().instance();
        Wallet {
            child_signer: store.get(&Key::ChildSigner).unwrap(),
            parent_signer: store.get(&Key::ParentSigner).unwrap(),
            token: store.get(&Key::Token).unwrap(),
            family: store.get(&Key::Family),
            daily_limit: daily_limit(&env),
            spent_today: spent_today(&env),
            payees: payees(&env),
            frozen: is_frozen(&env),
        }
    }

    // Only a parent can approve the functions below, because `__check_auth` refuses them from a child.

    pub fn set_limit(env: Env, daily_limit: i128) {
        need_parent(&env);
        save_limit(&env, daily_limit);
        LimitChanged { daily_limit }.publish(&env);
    }

    pub fn allow(env: Env, payee: Address) {
        need_parent(&env);
        let mut list = payees(&env);
        if list.contains(&payee) {
            return;
        }
        if list.len() >= MAX_PAYEES {
            panic_with_error!(&env, Error::TooManyPayees);
        }
        list.push_back(payee.clone());
        env.storage().instance().set(&Key::Payees, &list);
        PayeeAllowed { payee }.publish(&env);
    }

    pub fn disallow(env: Env, payee: Address) {
        need_parent(&env);
        let mut list = payees(&env);
        if let Some(at) = list.first_index_of(&payee) {
            list.remove(at);
            env.storage().instance().set(&Key::Payees, &list);
            PayeeRemoved { payee }.publish(&env);
        }
    }

    pub fn freeze(env: Env) {
        set_frozen(&env, true);
    }

    pub fn unfreeze(env: Env) {
        set_frozen(&env, false);
    }

    /// Replaces the child's passkey, for example after a phone is lost. The old one stops working at once.
    pub fn set_child_signer(env: Env, child_signer: BytesN<65>) {
        need_parent(&env);
        save_child_key(&env, &child_signer);
        ChildKeyChanged { child_signer }.publish(&env);
    }

    pub fn set_family(env: Env, family: Address) {
        need_parent(&env);
        env.storage().instance().set(&Key::Family, &family);
        FamilyChanged { family }.publish(&env);
    }
}

#[contractimpl(contracttrait)]
impl CustomAccountInterface for PocketAccount {
    type Signature = Approval;
    type Error = Error;

    fn __check_auth(env: Env, signature_payload: Hash<32>, approval: Approval, auth_contexts: Vec<Context>) -> Result<(), Error> {
        let check = |key: Key, signature: &PasskeySignature| {
            let signer: BytesN<65> = env.storage().instance().get(&key).unwrap();
            webauthn::verify(&env, &signer, &signature_payload, signature)
        };
        let spending = match &approval {
            Approval::Child(child) => {
                check(Key::ChildSigner, child)?;
                child_spending(&env, &auth_contexts)?
            }
            Approval::Parent(parent) => {
                check(Key::ParentSigner, parent)?;
                parent_spending(&env, &auth_contexts)
            }
            Approval::Both(child, parent) => {
                check(Key::ChildSigner, child)?;
                check(Key::ParentSigner, parent)?;
                parent_spending(&env, &auth_contexts)
            }
        };
        if spending > 0 {
            let amount = spent_today(&env).saturating_add(spending);
            env.storage().instance().set(&Key::Spent, &Spent { day: today(&env), amount });
        }
        renew(&env);
        Ok(())
    }
}

/// Checks every action that a child approved alone. Returns how much of the daily limit they use together.
fn child_spending(env: &Env, contexts: &Vec<Context>) -> Result<i128, Error> {
    if is_frozen(env) {
        return Err(Error::Frozen);
    }
    let store = env.storage().instance();
    let token: Address = store.get(&Key::Token).unwrap();
    let family: Option<Address> = store.get(&Key::Family);
    let is_family = |a: &Address| family.as_ref() == Some(a);

    // Money can move to the family contract only as part of a deposit into a goal.
    let deposits = contexts.iter().any(|c| matches!(c, Context::Contract(c) if is_family(&c.contract) && c.fn_name == Symbol::new(env, DEPOSIT)));
    let list = payees(env);
    let mut total: i128 = 0;

    for context in contexts.iter() {
        // A child cannot create contracts.
        let Context::Contract(call) = context else { return Err(Error::NeedsParent) };
        if is_family(&call.contract) {
            if !CHILD_FUNCTIONS.iter().any(|name| call.fn_name == Symbol::new(env, name)) {
                return Err(Error::NeedsParent);
            }
        } else if call.contract == token {
            let (to, amount) = read_transfer(env, &call).ok_or(Error::NeedsParent)?;
            if is_family(&to) {
                if !deposits {
                    return Err(Error::NeedsParent);
                }
            } else if list.contains(&to) {
                total = total.checked_add(amount).ok_or(Error::OverLimit)?;
            } else {
                return Err(Error::NewPayee);
            }
        } else {
            return Err(Error::NeedsParent);
        }
    }
    if total > 0 && spent_today(env).checked_add(total).is_none_or(|sum| sum > daily_limit(env)) {
        return Err(Error::OverLimit);
    }
    Ok(total)
}

/// A parent can approve anything, but payments still count toward the total for the day.
fn parent_spending(env: &Env, contexts: &Vec<Context>) -> i128 {
    let store = env.storage().instance();
    let token: Address = store.get(&Key::Token).unwrap();
    let family: Option<Address> = store.get(&Key::Family);
    contexts.iter().fold(0i128, |total, context| match context {
        Context::Contract(call) if call.contract == token => match read_transfer(env, &call) {
            Some((to, amount)) if family.as_ref() != Some(&to) => total.saturating_add(amount),
            _ => total,
        },
        _ => total,
    })
}

/// Reads the payee and the amount of `transfer(from, to, amount)`. Anything unusual returns `None`.
fn read_transfer(env: &Env, call: &ContractContext) -> Option<(Address, i128)> {
    if call.fn_name != symbol_short!("transfer") || call.args.len() != 3 {
        return None;
    }
    let from = Address::try_from_val(env, &call.args.get(0)?).ok()?;
    let to = Address::try_from_val(env, &call.args.get(1)?).ok()?;
    let amount = i128::try_from_val(env, &call.args.get(2)?).ok()?;
    (from == env.current_contract_address() && amount >= 0).then_some((to, amount))
}

/// Asks this wallet to approve a change to itself. `__check_auth` accepts that from a parent only.
fn need_parent(env: &Env) {
    env.current_contract_address().require_auth();
}

fn set_frozen(env: &Env, frozen: bool) {
    need_parent(env);
    env.storage().instance().set(&Key::Frozen, &frozen);
    FreezeChanged { frozen }.publish(env);
}

fn save_limit(env: &Env, limit: i128) {
    if limit < 0 {
        panic_with_error!(env, Error::NegativeLimit);
    }
    env.storage().instance().set(&Key::DailyLimit, &limit);
}

fn save_child_key(env: &Env, key: &BytesN<65>) {
    check_key(env, key);
    let store = env.storage().instance();
    if store.get::<_, BytesN<65>>(&Key::ParentSigner).as_ref() == Some(key) {
        panic_with_error!(env, Error::SameKey);
    }
    store.set(&Key::ChildSigner, key);
}

fn check_key(env: &Env, key: &BytesN<65>) {
    if key.get(0) != Some(4) {
        panic_with_error!(env, Error::BadKey);
    }
}

fn today(env: &Env) -> u64 {
    env.ledger().timestamp() / DAY
}

fn spent_today(env: &Env) -> i128 {
    match env.storage().instance().get::<_, Spent>(&Key::Spent) {
        Some(spent) if spent.day == today(env) => spent.amount,
        _ => 0,
    }
}

fn daily_limit(env: &Env) -> i128 {
    env.storage().instance().get(&Key::DailyLimit).unwrap()
}

fn payees(env: &Env) -> Vec<Address> {
    env.storage().instance().get(&Key::Payees).unwrap_or(Vec::new(env))
}

fn is_frozen(env: &Env) -> bool {
    env.storage().instance().get(&Key::Frozen).unwrap_or(false)
}

/// Stellar archives data that nobody uses for a long time. This keeps a wallet that is in use from being archived.
fn renew(env: &Env) {
    env.storage().instance().extend_ttl(RENEW_BELOW, KEEP_FOR);
}

#[cfg(test)]
mod test;
