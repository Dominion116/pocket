#![no_std]
//! Gives away demo dollars on the test network, so that anybody can try Pocket without asking for money.
//!
//! The demo dollar is an ordinary Stellar asset that has no value. This contract is its administrator, so nobody has
//! to keep a secret key to create more of it.
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, panic_with_error, token::StellarAssetClient, Address, Env};

/// The most that one call can give, which is 100 dollars. Stellar assets have seven decimal places.
pub const MOST: i128 = 100 * 10_000_000;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// The amount has to be more than zero and no more than 100 dollars.
    BadAmount = 1,
}

#[contracttype]
enum Key {
    Token,
}

#[contract]
pub struct Faucet;

#[contractimpl]
impl Faucet {
    pub fn __constructor(env: Env, token: Address) {
        env.storage().instance().set(&Key::Token, &token);
    }

    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&Key::Token).unwrap()
    }

    /// Creates demo dollars for `to`. Anybody can call this, because the money has no value.
    pub fn give(env: Env, to: Address, amount: i128) {
        if amount <= 0 || amount > MOST {
            panic_with_error!(&env, Error::BadAmount);
        }
        env.storage().instance().extend_ttl(60 * 17_280, 90 * 17_280);
        StellarAssetClient::new(&env, &Self::token(env.clone())).mint(&to, &amount);
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, token::TokenClient};

    #[test]
    fn gives_up_to_a_hundred_dollars() {
        let env = Env::default();
        let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
        let id = env.register(Faucet, (asset.address(),));
        env.mock_all_auths();
        StellarAssetClient::new(&env, &asset.address()).set_admin(&id);
        env.set_auths(&[]); // From here on, nobody signs anything.

        let (faucet, amara) = (FaucetClient::new(&env, &id), Address::generate(&env));
        faucet.give(&amara, &MOST);
        assert_eq!(TokenClient::new(&env, &asset.address()).balance(&amara), MOST);
        for amount in [-1, 0, MOST + 1] {
            assert_eq!(faucet.try_give(&amara, &amount), Err(Ok(Error::BadAmount.into())));
        }
    }
}
