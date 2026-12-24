use super::*;
use soroban_sdk::{
    testutils::{storage::Instance as _, Ledger as _},
    vec, Address, Bytes, IntoVal, InvokeError,
};
use webauthn::testutils::Passkey;

const PAYLOAD: [u8; 32] = [7; 32];

fn setup(env: &Env) -> Address {
    env.register(PasskeyAccount, (Passkey::new(1).public_key(env),))
}

fn check(env: &Env, account: &Address, signature: PasskeySignature) -> Result<(), Result<Error, InvokeError>> {
    env.try_invoke_contract_check_auth::<Error>(account, &BytesN::from_array(env, &PAYLOAD), signature.into_val(env), &vec![env])
}

#[test]
fn accepts_only_the_right_passkey() {
    let env = Env::default();
    let account = setup(&env);
    assert_eq!(check(&env, &account, Passkey::new(1).sign(&env, &PAYLOAD)), Ok(()));
    assert!(matches!(check(&env, &account, Passkey::new(2).sign(&env, &PAYLOAD)), Err(Err(_))));
}

#[test]
fn refuses_an_approval_for_something_else() {
    let env = Env::default();
    let account = setup(&env);
    let other = Passkey::new(1).sign(&env, &[8; 32]);
    assert_eq!(check(&env, &account, other), Err(Ok(Error::WrongChallenge)));
    let registration = Passkey::new(1).sign_as(&env, &PAYLOAD, "webauthn.create", 0x05);
    assert_eq!(check(&env, &account, registration), Err(Ok(Error::WrongChallenge)));
}

#[test]
fn needs_presence_and_verification() {
    let env = Env::default();
    let account = setup(&env);
    for flags in [0x00, 0x01, 0x04] {
        let signature = Passkey::new(1).sign_as(&env, &PAYLOAD, "webauthn.get", flags);
        assert_eq!(check(&env, &account, signature), Err(Ok(Error::NotVerified)));
    }
}

#[test]
fn refuses_changed_or_short_data() {
    let env = Env::default();
    let account = setup(&env);
    let good = Passkey::new(1).sign(&env, &PAYLOAD);

    let mut changed = good.clone();
    changed.authenticator_data.set(36, 2);
    assert!(matches!(check(&env, &account, changed), Err(Err(_))));

    let mut short = good.clone();
    short.authenticator_data = short.authenticator_data.slice(0..36);
    assert_eq!(check(&env, &account, short), Err(Ok(Error::BadAuthenticatorData)));

    let mut empty = good;
    empty.client_data_json = Bytes::new(&env);
    assert_eq!(check(&env, &account, empty), Err(Ok(Error::WrongChallenge)));
}

#[test]
fn use_keeps_the_account_from_being_archived() {
    let env = Env::default();
    let account = setup(&env);
    let left = || env.as_contract(&account, || env.storage().instance().get_ttl());
    assert_eq!(left(), KEEP_FOR);
    env.ledger().with_mut(|l| l.sequence_number += 40 * LEDGERS_A_DAY);
    assert_eq!(left(), 50 * LEDGERS_A_DAY);
    assert_eq!(check(&env, &account, Passkey::new(1).sign(&env, &PAYLOAD)), Ok(()));
    assert_eq!(left(), KEEP_FOR);
}
