extern crate std;
use super::*;
use soroban_sdk::{
    testutils::{storage::Instance as _, Address as _, Events as _, Ledger as _, MuxedAddress as _},
    vec, IntoVal, InvokeError, MuxedAddress, Val,
};
use webauthn::testutils::Passkey;

const PAYLOAD: [u8; 32] = [7; 32];
const CHILD: u8 = 1;
const PARENT: u8 = 2;
const STRANGER: u8 = 3;

type Outcome = Result<(), Result<Error, InvokeError>>;
const OK: Outcome = Ok(());
const fn no(error: Error) -> Outcome {
    Err(Ok(error))
}

struct Test {
    env: Env,
    account: Address,
    token: Address,
    family: Address,
    shop: Address,
}

impl Test {
    /// Makes a wallet with a limit of 500 that can pay one shop.
    fn new() -> Self {
        let env = Env::default();
        env.ledger().set_timestamp(20_000 * DAY + 100);
        let (token, family, shop) = (Address::generate(&env), Address::generate(&env), Address::generate(&env));
        let account = env.register(
            PocketAccount,
            (Passkey::new(CHILD).public_key(&env), Passkey::new(PARENT).public_key(&env), token.clone(), 500i128, Some(family.clone())),
        );
        let t = Self { env, account, token, family, shop };
        t.as_parent(|c| c.allow(&t.shop));
        t
    }

    fn client(&self) -> PocketAccountClient<'_> {
        PocketAccountClient::new(&self.env, &self.account)
    }

    /// Changes a setting without a signature. Other tests check who is allowed to do that.
    fn as_parent(&self, change: impl Fn(&PocketAccountClient)) {
        self.env.mock_all_auths();
        change(&self.client());
        self.env.set_auths(&[]);
    }

    fn call(&self, contract: &Address, name: &str, args: Vec<Val>) -> Context {
        Context::Contract(ContractContext { contract: contract.clone(), fn_name: Symbol::new(&self.env, name), args })
    }

    fn pay(&self, to: &Address, amount: i128) -> Context {
        self.call(&self.token, "transfer", (self.account.clone(), to.clone(), amount).into_val(&self.env))
    }

    fn to_family(&self, name: &str) -> Context {
        self.call(&self.family, name, vec![&self.env])
    }

    fn check(&self, approval: Approval, contexts: &[Context]) -> Outcome {
        self.env.try_invoke_contract_check_auth::<Error>(
            &self.account,
            &BytesN::from_array(&self.env, &PAYLOAD),
            approval.into_val(&self.env),
            &Vec::from_slice(&self.env, contexts),
        )
    }

    fn sign(&self, who: u8) -> PasskeySignature {
        Passkey::new(who).sign(&self.env, &PAYLOAD)
    }
    fn child(&self, contexts: &[Context]) -> Outcome {
        self.check(Approval::Child(self.sign(CHILD)), contexts)
    }
    fn parent(&self, contexts: &[Context]) -> Outcome {
        self.check(Approval::Parent(self.sign(PARENT)), contexts)
    }
    fn both(&self, contexts: &[Context]) -> Outcome {
        self.check(Approval::Both(self.sign(CHILD), self.sign(PARENT)), contexts)
    }
    fn spent(&self) -> i128 {
        self.client().wallet().spent_today
    }
}

#[test]
fn child_pays_an_approved_payee_up_to_the_limit() {
    let t = Test::new();
    assert_eq!(t.child(&[t.pay(&t.shop, 300)]), OK);
    assert_eq!(t.spent(), 300);
    assert_eq!(t.child(&[t.pay(&t.shop, 201)]), no(Error::OverLimit));
    assert_eq!(t.spent(), 300); // A refused payment does not count.
    assert_eq!(t.child(&[t.pay(&t.shop, 200)]), OK);
    assert_eq!(t.child(&[t.pay(&t.shop, 1)]), no(Error::OverLimit));
}

#[test]
fn limit_starts_again_the_next_day() {
    let t = Test::new();
    assert_eq!(t.child(&[t.pay(&t.shop, 500)]), OK);
    t.env.ledger().set_timestamp(20_001 * DAY - 1);
    assert_eq!(t.child(&[t.pay(&t.shop, 1)]), no(Error::OverLimit));
    t.env.ledger().set_timestamp(20_001 * DAY);
    assert_eq!(t.spent(), 0);
    assert_eq!(t.child(&[t.pay(&t.shop, 500)]), OK);
}

#[test]
fn several_payments_in_one_approval_are_added_together() {
    let t = Test::new();
    assert_eq!(t.child(&[t.pay(&t.shop, 300), t.pay(&t.shop, 300)]), no(Error::OverLimit));
    assert_eq!(t.child(&[t.pay(&t.shop, i128::MAX), t.pay(&t.shop, i128::MAX)]), no(Error::OverLimit));
    assert_eq!(t.child(&[t.pay(&t.shop, 200), t.pay(&t.shop, 300)]), OK);
    assert_eq!(t.spent(), 500);
}

#[test]
fn new_payee_needs_a_parent() {
    let t = Test::new();
    let kofi = Address::generate(&t.env);
    assert_eq!(t.child(&[t.pay(&kofi, 1)]), no(Error::NewPayee));
    // One approved payment does not hide another.
    assert_eq!(t.child(&[t.pay(&t.shop, 1), t.pay(&kofi, 1)]), no(Error::NewPayee));
    assert_eq!(t.parent(&[t.pay(&kofi, 1)]), OK);
    assert_eq!(t.child(&[t.pay(&kofi, 1)]), no(Error::NewPayee)); // Approving once does not add the payee.
    t.as_parent(|c| c.allow(&kofi));
    assert_eq!(t.child(&[t.pay(&kofi, 1)]), OK);
    t.as_parent(|c| c.disallow(&kofi));
    assert_eq!(t.child(&[t.pay(&kofi, 1)]), no(Error::NewPayee));
}

#[test]
fn parent_can_go_over_the_limit_and_it_counts() {
    let t = Test::new();
    assert_eq!(t.parent(&[t.pay(&t.shop, 450)]), OK);
    assert_eq!(t.child(&[t.pay(&t.shop, 51)]), no(Error::OverLimit));
    assert_eq!(t.both(&[t.pay(&t.shop, 1_000)]), OK);
    assert_eq!(t.spent(), 1_450);
    assert_eq!(t.child(&[t.pay(&t.shop, 1)]), no(Error::OverLimit));
    assert_eq!(t.parent(&[t.pay(&t.shop, i128::MAX)]), OK); // The total stops at the largest number.
    assert_eq!(t.child(&[t.pay(&t.shop, 1)]), no(Error::OverLimit));
}

#[test]
fn frozen_wallet_refuses_the_child_but_not_the_parent() {
    let t = Test::new();
    t.as_parent(|c| c.freeze());
    assert_eq!(t.child(&[t.pay(&t.shop, 1)]), no(Error::Frozen));
    assert_eq!(t.child(&[t.to_family("submit_chore")]), no(Error::Frozen));
    assert_eq!(t.child(&[]), no(Error::Frozen));
    assert_eq!(t.parent(&[t.pay(&t.shop, 1)]), OK);
    assert_eq!(t.both(&[t.pay(&t.shop, 1)]), OK);
    t.as_parent(|c| c.unfreeze());
    assert_eq!(t.child(&[t.pay(&t.shop, 1)]), OK);
}

#[test]
fn child_cannot_change_the_rules() {
    let t = Test::new();
    for name in ["set_limit", "allow", "disallow", "freeze", "unfreeze", "set_child_signer", "set_family"] {
        let change = t.call(&t.account, name, vec![&t.env]);
        assert_eq!(t.child(&[change.clone()]), no(Error::NeedsParent), "{name}");
        assert_eq!(t.parent(&[change]), OK, "{name}");
    }
}

#[test]
fn settings_need_this_wallets_approval() {
    let t = Test::new();
    let c = t.client();
    let key = Passkey::new(STRANGER).public_key(&t.env);
    assert!(c.try_set_limit(&9_999).is_err());
    assert!(c.try_allow(&t.token).is_err());
    assert!(c.try_disallow(&t.shop).is_err());
    assert!(c.try_freeze().is_err());
    assert!(c.try_unfreeze().is_err());
    assert!(c.try_set_child_signer(&key).is_err());
    assert!(c.try_set_family(&t.shop).is_err());
    let w = c.wallet();
    assert_eq!((w.daily_limit, w.frozen, w.payees, w.family), (500, false, vec![&t.env, t.shop.clone()], Some(t.family.clone())));
}

#[test]
fn child_can_only_transfer() {
    let t = Test::new();
    let (env, me, shop) = (&t.env, t.account.clone(), t.shop.clone());
    let other = Address::generate(env);
    let cases = [
        t.call(&t.token, "approve", (me.clone(), shop.clone(), 1i128, 100u32).into_val(env)),
        t.call(&t.token, "burn", (me.clone(), 1i128).into_val(env)),
        t.call(&t.token, "transfer_from", (me.clone(), other.clone(), shop.clone(), 1i128).into_val(env)),
        t.call(&t.token, "transfer", (me.clone(), shop.clone(), -1i128).into_val(env)),
        t.call(&t.token, "transfer", (other.clone(), shop.clone(), 1i128).into_val(env)),
        t.call(&t.token, "transfer", (me.clone(), shop.clone()).into_val(env)),
        t.call(&t.token, "transfer", (me.clone(), MuxedAddress::generate(env), 1i128).into_val(env)),
        t.call(&other, "transfer", (me, shop, 1i128).into_val(env)), // This is another currency.
        Context::CreateContractHostFn(soroban_sdk::auth::CreateContractHostFnContext {
            executable: soroban_sdk::auth::ContractExecutable::Wasm(BytesN::from_array(env, &[0; 32])),
            salt: BytesN::from_array(env, &[0; 32]),
        }),
    ];
    for (i, case) in cases.into_iter().enumerate() {
        assert_eq!(t.child(&[case.clone()]), no(Error::NeedsParent), "case {i}");
        assert_eq!(t.child(&[t.pay(&t.shop, 1), case]), no(Error::NeedsParent), "case {i} after a payment");
    }
    assert_eq!(t.spent(), 0);
}

#[test]
fn child_uses_the_family_contract() {
    let t = Test::new();
    for name in CHILD_FUNCTIONS {
        assert_eq!(t.child(&[t.to_family(name)]), OK, "{name}");
    }
    for name in ["approve_chore", "post_chore", "set_allowance", "anything_else"] {
        assert_eq!(t.child(&[t.to_family(name)]), no(Error::NeedsParent), "{name}");
    }
}

#[test]
fn saving_does_not_use_the_daily_limit() {
    let t = Test::new();
    assert_eq!(t.child(&[t.to_family(DEPOSIT), t.pay(&t.family, 2_000)]), OK);
    assert_eq!(t.spent(), 0);
    // Money sent to the family contract without a goal would be lost, so a child cannot do that.
    assert_eq!(t.child(&[t.pay(&t.family, 1)]), no(Error::NeedsParent));
    assert_eq!(t.child(&[t.to_family("submit_chore"), t.pay(&t.family, 1)]), no(Error::NeedsParent));
    // A deposit does not let another payment through.
    assert_eq!(t.child(&[t.to_family(DEPOSIT), t.pay(&t.shop, 501)]), no(Error::OverLimit));
}

#[test]
fn wallet_without_a_family_only_pays() {
    let env = Env::default();
    let (token, family) = (Address::generate(&env), Address::generate(&env));
    let account = env.register(
        PocketAccount,
        (Passkey::new(CHILD).public_key(&env), Passkey::new(PARENT).public_key(&env), token.clone(), 500i128, None::<Address>),
    );
    let t = Test { shop: Address::generate(&env), env, account, token, family };
    assert_eq!(t.child(&[t.to_family("submit_chore")]), no(Error::NeedsParent));
    t.as_parent(|c| c.set_family(&t.family));
    assert_eq!(t.child(&[t.to_family("submit_chore")]), OK);
}

#[test]
fn each_signature_has_to_come_from_the_right_person() {
    let t = Test::new();
    let pay = [t.pay(&t.shop, 1)];
    let (child, parent, stranger) = (t.sign(CHILD), t.sign(PARENT), t.sign(STRANGER));
    for wrong in [
        Approval::Child(parent.clone()),
        Approval::Child(stranger.clone()),
        Approval::Parent(child.clone()), // A child cannot claim to be the parent.
        Approval::Parent(stranger.clone()),
        Approval::Both(child.clone(), child.clone()),
        Approval::Both(parent.clone(), parent.clone()),
        Approval::Both(child, stranger.clone()),
        Approval::Both(stranger, parent),
    ] {
        assert!(matches!(t.check(wrong, &pay), Err(Err(_))));
    }
    let old = Passkey::new(PARENT).sign(&t.env, &[8; 32]);
    assert_eq!(t.check(Approval::Parent(old), &pay), no(Error::WrongChallenge));
    assert_eq!(t.spent(), 0);
}

#[test]
fn replacing_a_lost_key_stops_the_old_one() {
    let t = Test::new();
    t.as_parent(|c| c.set_child_signer(&Passkey::new(STRANGER).public_key(&t.env)));
    assert!(matches!(t.child(&[t.pay(&t.shop, 1)]), Err(Err(_))));
    assert_eq!(t.check(Approval::Child(t.sign(STRANGER)), &[t.pay(&t.shop, 1)]), OK);
}

#[test]
fn refuses_bad_settings() {
    let t = Test::new();
    t.env.mock_all_auths();
    let c = t.client();
    assert_eq!(c.try_set_limit(&-1), Err(Ok(Error::NegativeLimit.into())));
    assert_eq!(c.try_set_child_signer(&Passkey::new(PARENT).public_key(&t.env)), Err(Ok(Error::SameKey.into())));
    assert_eq!(c.try_set_child_signer(&BytesN::from_array(&t.env, &[2; 65])), Err(Ok(Error::BadKey.into())));
    c.allow(&t.shop); // Adding a payee twice changes nothing.
    assert_eq!(c.wallet().payees.len(), 1);
    for _ in 1..MAX_PAYEES {
        c.allow(&Address::generate(&t.env));
    }
    assert_eq!(c.try_allow(&Address::generate(&t.env)), Err(Ok(Error::TooManyPayees.into())));
}

#[test]
fn limit_of_zero_stops_child_payments() {
    let t = Test::new();
    t.as_parent(|c| c.set_limit(&0));
    assert_eq!(t.child(&[t.pay(&t.shop, 1)]), no(Error::OverLimit));
    assert_eq!(t.child(&[t.pay(&t.shop, 0)]), OK);
}

#[test]
fn changes_publish_events_and_use_renews_the_wallet() {
    let t = Test::new();
    t.env.mock_all_auths();
    t.client().freeze();
    assert_eq!(t.env.events().all().events().len(), 1);
    t.client().unfreeze();
    t.env.set_auths(&[]);
    assert_eq!(t.child(&[t.pay(&t.shop, 1)]), OK);
    t.env.as_contract(&t.account, || assert!(t.env.storage().instance().get_ttl() >= RENEW_BELOW));
}
