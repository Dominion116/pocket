#![no_std]
//! The smallest contract that needs somebody's approval. It proves that an account can sign on testnet.
use soroban_sdk::{contract, contractevent, contractimpl, contracttype, Address, Env};

#[contracttype]
enum Key {
    Count(Address),
}

#[contractevent]
pub struct Greeted {
    #[topic]
    pub from: Address,
    pub count: u32,
}

#[contract]
pub struct Hello;

#[contractimpl]
impl Hello {
    /// Counts a greeting from `from`, who has to approve the call. Returns the new count.
    pub fn hello(env: Env, from: Address) -> u32 {
        from.require_auth();
        let count = Self::count(env.clone(), from.clone()) + 1;
        env.storage().persistent().set(&Key::Count(from.clone()), &count);
        Greeted { from, count }.publish(&env);
        count
    }

    pub fn count(env: Env, from: Address) -> u32 {
        env.storage().persistent().get(&Key::Count(from)).unwrap_or(0)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::Address as _;

    #[test]
    fn counts_each_person_separately() {
        let env = Env::default();
        env.mock_all_auths();
        let client = HelloClient::new(&env, &env.register(Hello, ()));
        let (amara, tobi) = (Address::generate(&env), Address::generate(&env));
        assert_eq!(client.hello(&amara), 1);
        assert_eq!(client.hello(&amara), 2);
        assert_eq!(client.count(&tobi), 0);
        assert_eq!(env.auths().len(), 0); // The last call only reads.
    }

    #[test]
    fn needs_approval() {
        let env = Env::default();
        let client = HelloClient::new(&env, &env.register(Hello, ()));
        let amara = Address::generate(&env);
        assert!(client.try_hello(&amara).is_err());
        assert_eq!(client.count(&amara), 0);
    }
}
