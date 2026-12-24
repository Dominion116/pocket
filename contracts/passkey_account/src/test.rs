extern crate std;
use super::*;
use p256::ecdsa::{signature::Signer, Signature, SigningKey};
use soroban_sdk::{vec, Address, InvokeError, IntoVal};
use std::{format, string::String, vec::Vec as StdVec};

const PAYLOAD: [u8; 32] = [7; 32];

fn key(seed: u8) -> SigningKey {
    SigningKey::from_slice(&[seed; 32]).unwrap()
}

fn setup(env: &Env) -> Address {
    let public = key(1).verifying_key().to_encoded_point(false);
    let public: [u8; 65] = public.as_bytes().try_into().unwrap();
    env.register(PasskeyAccount, (BytesN::from_array(env, &public),))
}

fn client_json(kind: &str, payload: &[u8; 32]) -> String {
    let challenge = String::from_utf8(base64url(payload).to_vec()).unwrap();
    format!(r#"{{"type":"{kind}","challenge":"{challenge}","origin":"https://pocket-c9a.pages.dev","crossOrigin":false}}"#)
}

/// Signs in the same way as a real device.
fn sign(env: &Env, with: &SigningKey, flags: u8, json: &str) -> PasskeySignature {
    let mut data: StdVec<u8> = std::vec![9; 32];
    data.push(flags);
    data.extend([0, 0, 0, 1]);
    let mut message = data.clone();
    message.extend(env.crypto().sha256(&Bytes::from_slice(env, json.as_bytes())).to_array());
    let signature: Signature = with.sign(&message);
    let signature = signature.normalize_s().unwrap_or(signature);
    PasskeySignature {
        authenticator_data: Bytes::from_slice(env, &data),
        client_data_json: Bytes::from_slice(env, json.as_bytes()),
        signature: BytesN::from_array(env, &signature.to_bytes().into()),
    }
}

fn check(env: &Env, account: &Address, signature: PasskeySignature) -> Result<(), Result<Error, InvokeError>> {
    env.try_invoke_contract_check_auth::<Error>(
        account,
        &BytesN::from_array(env, &PAYLOAD),
        signature.into_val(env),
        &vec![env],
    )
}

#[test]
fn accepts_the_right_passkey() {
    let env = Env::default();
    let account = setup(&env);
    let signature = sign(&env, &key(1), 0x1d, &client_json("webauthn.get", &PAYLOAD));
    assert_eq!(check(&env, &account, signature), Ok(()));
}

#[test]
fn refuses_another_passkey() {
    let env = Env::default();
    let account = setup(&env);
    let signature = sign(&env, &key(2), 0x05, &client_json("webauthn.get", &PAYLOAD));
    assert!(matches!(check(&env, &account, signature), Err(Err(_))));
}

#[test]
fn refuses_an_approval_for_another_transaction() {
    let env = Env::default();
    let account = setup(&env);
    let signature = sign(&env, &key(1), 0x05, &client_json("webauthn.get", &[8; 32]));
    assert_eq!(check(&env, &account, signature), Err(Ok(Error::WrongChallenge)));
}

#[test]
fn refuses_a_registration_response() {
    let env = Env::default();
    let account = setup(&env);
    let signature = sign(&env, &key(1), 0x05, &client_json("webauthn.create", &PAYLOAD));
    assert_eq!(check(&env, &account, signature), Err(Ok(Error::WrongChallenge)));
}

#[test]
fn needs_presence_and_verification() {
    let env = Env::default();
    let account = setup(&env);
    for flags in [0x00, 0x01, 0x04] {
        let signature = sign(&env, &key(1), flags, &client_json("webauthn.get", &PAYLOAD));
        assert_eq!(check(&env, &account, signature), Err(Ok(Error::NotVerified)));
    }
}

#[test]
fn refuses_changed_or_short_data() {
    let env = Env::default();
    let account = setup(&env);
    let good = sign(&env, &key(1), 0x05, &client_json("webauthn.get", &PAYLOAD));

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
fn encodes_the_challenge_like_a_browser() {
    let mut input = [0u8; 32];
    for (i, b) in input.iter_mut().enumerate() {
        *b = (i * 8 + 3) as u8;
    }
    assert_eq!(&base64url(&input), b"AwsTGyMrMztDS1NbY2tze4OLk5ujq7O7w8vT2-Pr8_s");
}
