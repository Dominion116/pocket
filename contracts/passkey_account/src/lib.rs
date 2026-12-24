#![no_std]
//! A Stellar account that is controlled by one passkey. The passkey test page uses it.
//!
//! It has no spending limits, no parent key and no recovery, so it must not hold anything of value.
//! `pocket_account` is the real wallet.
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    BytesN, Env, Vec,
};
use webauthn::{PasskeySignature, Problem};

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
        Ok(())
    }
}

#[cfg(test)]
mod test;
