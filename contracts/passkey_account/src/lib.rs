#![no_std]
//! A Stellar account that is controlled by one passkey. A parent approves family matters with it, and the passkey test
//! page uses it too.
//!
//! It has no spending limits and no recovery, so it should not hold anything of value. `pocket_account` is the wallet for
//! children.
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    BytesN, Env, Vec,
};
use webauthn::{PasskeySignature, Problem};

const LEDGERS_A_DAY: u32 = 17_280;
const KEEP_FOR: u32 = 90 * LEDGERS_A_DAY;
const RENEW_BELOW: u32 = 60 * LEDGERS_A_DAY;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    BadAuthenticatorData = 1,
    NotVerified = 2,
    WrongChallenge = 3,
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

#[contracttype]
enum Key {
    Signer,
}

#[contract]
pub struct PasskeyAccount;

#[contractimpl]
impl PasskeyAccount {
    /// `signer` is the public key in its 65-byte uncompressed form.
    pub fn __constructor(env: Env, signer: BytesN<65>) {
        env.storage().instance().set(&Key::Signer, &signer);
        renew(&env);
    }

    pub fn signer(env: Env) -> BytesN<65> {
        env.storage().instance().get(&Key::Signer).unwrap()
    }
}

#[contractimpl(contracttrait)]
impl CustomAccountInterface for PasskeyAccount {
    type Signature = PasskeySignature;
    type Error = Error;

    fn __check_auth(env: Env, signature_payload: Hash<32>, signature: PasskeySignature, _auth_contexts: Vec<Context>) -> Result<(), Error> {
        webauthn::verify(&env, &Self::signer(env.clone()), &signature_payload, &signature)?;
        renew(&env);
        Ok(())
    }
}

/// Stellar archives data that nobody uses for a long time. This keeps an account that is in use from being archived.
fn renew(env: &Env) {
    env.storage().instance().extend_ttl(RENEW_BELOW, KEEP_FOR);
}

#[cfg(test)]
mod test;
