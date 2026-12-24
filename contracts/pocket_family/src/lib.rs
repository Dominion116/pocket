#![no_std]
//! One family's shared money and rules: allowance, chores, savings goals, lessons and streaks.
//!
//! - The parent approves changes to the rules and every payment for a chore.
//! - A child approves their own chores, goals and lessons with the wallet in `pocket_account`.
//! - Anybody can pay money in, and anybody can trigger an allowance that is due.
//!
//! The contract holds the money that children have saved and the family pot. The pot is whatever is left after the
//! savings are set aside, so nothing here can spend a child's savings on something else.
//!
//! Everything on Stellar is public. The contract never stores the name of a child, but the names of chores and goals can
//! be read by anybody.
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token::TokenClient, Address, BytesN, Env,
    String, Vec,
};

const DAY: u64 = 86_400;
// These lists are read as a whole, so they have to stay small.
const MAX_CHILDREN: u32 = 8;
const MAX_CHORES: u32 = 30;
const MAX_GOALS: u32 = 10;
const MAX_LESSONS: u32 = 20;
const MAX_NAME: u32 = 60; // This counts bytes, and some letters take more than one.
const LEDGERS_A_DAY: u32 = 17_280;
const KEEP_FOR: u32 = 90 * LEDGERS_A_DAY;
const RENEW_BELOW: u32 = 60 * LEDGERS_A_DAY;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// This wallet does not belong to a child in the family.
    UnknownChild = 1,
    AlreadyAdded = 2,
    /// The family has reached the most children, chores, goals or lessons that it can have.
    TooMany = 3,
    /// The amount has to be more than zero.
    BadAmount = 4,
    /// A name needs between 1 and 60 bytes.
    BadName = 5,
    /// An allowance needs at least a day between payments, and its first payment cannot be a full period late.
    BadSchedule = 6,
    /// The allowance is not due yet, or there is none.
    NotDue = 7,
    /// The family pot does not have enough money.
    PotTooSmall = 8,
    NoSuchChore = 9,
    /// The child has not said that this chore is finished.
    NotSubmitted = 10,
    AlreadySubmitted = 11,
    NoSuchGoal = 12,
    /// The goal already has all the money that it needs.
    GoalFull = 13,
    /// The goal has not been reached, and the parent has not opened it early.
    GoalLocked = 14,
    NoSuchLesson = 15,
    WrongAnswers = 16,
    /// The child already has the badge for this lesson.
    AlreadyPassed = 17,
}

/// An `amount` of zero means that there is no allowance. Times are in seconds.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Allowance {
    pub amount: i128,
    pub period: u64,
    pub next_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Goal {
    pub id: u32,
    pub name: String,
    pub target: i128,
    pub saved: i128,
    /// The parent agreed to open this goal before it was reached.
    pub released: bool,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Child {
    pub allowance: Allowance,
    pub goals: Vec<Goal>,
    /// The numbers of the lessons that the child has passed.
    pub badges: Vec<u32>,
    /// How many weeks in a row the child has saved.
    pub streak: u32,
    pub saved_week: u64,
}

/// A chore that still has to be done or checked. Finished chores are recorded in events only.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Chore {
    pub id: u32,
    pub child: Address,
    pub name: String,
    pub reward: i128,
    /// The child says that the chore is finished, and the parent has to check it.
    pub submitted: bool,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Lesson {
    /// The SHA-256 hash of four bytes: the number of the lesson and the three right answers.
    pub answers_hash: BytesN<32>,
    pub bonus: i128,
}

/// Everything the app needs to show the family page.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Family {
    pub parent: Address,
    pub token: Address,
    pub children: Vec<Address>,
    pub lessons: Vec<Lesson>,
    /// The money that can pay for allowance, chores and bonuses.
    pub pot: i128,
    /// The money that children have put in goals.
    pub saved: i128,
}

#[contracttype]
enum Key {
    Parent,
    Token,
    Children,
    Lessons,
    Saved,
    NextId,
    Chores,
    Child(Address),
}

#[contractevent]
pub struct ChildAdded {
    #[topic]
    pub child: Address,
}
#[contractevent]
pub struct PotFunded {
    #[topic]
    pub from: Address,
    pub amount: i128,
}
#[contractevent]
pub struct PotWithdrawn {
    #[topic]
    pub to: Address,
    pub amount: i128,
}
#[contractevent]
pub struct AllowanceSet {
    #[topic]
    pub child: Address,
    pub amount: i128,
    pub period: u64,
    pub next_at: u64,
}
#[contractevent]
pub struct AllowancePaid {
    #[topic]
    pub child: Address,
    pub amount: i128,
}
#[contractevent]
pub struct ChorePosted {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
    pub reward: i128,
}
#[contractevent]
pub struct ChoreSubmitted {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
}
#[contractevent]
pub struct ChoreApproved {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
    pub reward: i128,
}
#[contractevent]
pub struct ChoreRejected {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
}
#[contractevent]
pub struct ChoreRemoved {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
}
#[contractevent]
pub struct GoalCreated {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
    pub target: i128,
}
#[contractevent]
pub struct GoalDeposited {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
    pub amount: i128,
    pub saved: i128,
    pub streak: u32,
}
#[contractevent]
pub struct GoalReleased {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
}
#[contractevent]
pub struct GoalWithdrawn {
    #[topic]
    pub child: Address,
    pub id: u32,
    pub name: String,
    pub amount: i128,
}
#[contractevent]
pub struct BonusSet {
    #[topic]
    pub lesson: u32,
    pub bonus: i128,
}
#[contractevent]
pub struct LessonPassed {
    #[topic]
    pub child: Address,
    pub lesson: u32,
    pub bonus: i128,
}

#[contract]
pub struct PocketFamily;

#[contractimpl]
impl PocketFamily {
    /// `lessons` holds one answer hash for each lesson, in order. The first lesson is number 0.
    pub fn __constructor(env: Env, parent: Address, token: Address, lessons: Vec<BytesN<32>>) {
        if lessons.len() > MAX_LESSONS {
            panic_with_error!(&env, Error::TooMany);
        }
        let mut list = Vec::new(&env);
        for answers_hash in lessons.iter() {
            list.push_back(Lesson { answers_hash, bonus: 0 });
        }
        let store = env.storage().instance();
        store.set(&Key::Parent, &parent);
        store.set(&Key::Token, &token);
        store.set(&Key::Lessons, &list);
        renew(&env);
    }

    // Anybody can call the functions below.

    pub fn family(env: Env) -> Family {
        Family {
            parent: parent(&env),
            token: token(&env).address,
            children: children(&env),
            lessons: lessons(&env),
            pot: pot(&env),
            saved: saved(&env),
        }
    }

    /// The streak reads as zero once a full week has passed without saving.
    pub fn child(env: Env, child: Address) -> Child {
        let mut record = load(&env, &child);
        if record.saved_week + 1 < this_week(&env) {
            record.streak = 0;
        }
        record
    }

    /// The chores that still have to be done or checked.
    pub fn chores(env: Env) -> Vec<Chore> {
        chores(&env)
    }

    /// Moves money from `from` into the family pot. A plain transfer to this contract does the same without an event.
    pub fn fund(env: Env, from: Address, amount: i128) {
        from.require_auth();
        need_positive(&env, amount);
        renew(&env);
        token(&env).transfer(&from, &env.current_contract_address(), &amount);
        PotFunded { from, amount }.publish(&env);
    }

    /// Pays one allowance that is due. Nobody has to sign, because the money can go only to the child.
    /// After a missed payment, this can be called once for each period that has passed.
    pub fn pay_allowance(env: Env, child: Address) {
        let mut record = load(&env, &child);
        let amount = record.allowance.amount;
        if amount == 0 || env.ledger().timestamp() < record.allowance.next_at {
            panic_with_error!(&env, Error::NotDue);
        }
        record.allowance.next_at += record.allowance.period;
        save(&env, &child, &record);
        pay_from_pot(&env, &child, amount);
        AllowancePaid { child, amount }.publish(&env);
    }

    // The parent has to approve the functions below.

    pub fn add_child(env: Env, child: Address) {
        need_parent(&env);
        let mut list = children(&env);
        if list.contains(&child) {
            panic_with_error!(&env, Error::AlreadyAdded);
        }
        need_room(&env, list.len(), MAX_CHILDREN);
        list.push_back(child.clone());
        env.storage().instance().set(&Key::Children, &list);
        let record = Child {
            allowance: Allowance { amount: 0, period: 0, next_at: 0 },
            goals: Vec::new(&env),
            badges: Vec::new(&env),
            streak: 0,
            saved_week: 0,
        };
        save(&env, &child, &record);
        ChildAdded { child }.publish(&env);
    }

    /// Takes money out of the pot. The savings in goals cannot be reached this way.
    pub fn withdraw(env: Env, to: Address, amount: i128) {
        need_parent(&env);
        need_positive(&env, amount);
        pay_from_pot(&env, &to, amount);
        PotWithdrawn { to, amount }.publish(&env);
    }

    /// Replaces the allowance of a child. `start` is the time of the first payment, and an amount of zero stops it.
    pub fn set_allowance(env: Env, child: Address, amount: i128, period: u64, start: u64) {
        need_parent(&env);
        let mut record = load(&env, &child);
        record.allowance = if amount == 0 {
            Allowance { amount: 0, period: 0, next_at: 0 }
        } else {
            need_positive(&env, amount);
            // A start that is far in the past would let somebody collect many payments at once.
            let second = start.checked_add(period);
            if period < DAY || second.is_none_or(|at| at <= env.ledger().timestamp()) {
                panic_with_error!(&env, Error::BadSchedule);
            }
            Allowance { amount, period, next_at: start }
        };
        save(&env, &child, &record);
        let Allowance { amount, period, next_at } = record.allowance;
        AllowanceSet { child, amount, period, next_at }.publish(&env);
    }

    /// Returns the number of the new chore.
    pub fn post_chore(env: Env, child: Address, name: String, reward: i128) -> u32 {
        need_parent(&env);
        load(&env, &child); // This stops if the child is not in the family.
        need_name(&env, &name);
        need_positive(&env, reward);
        let mut list = chores(&env);
        need_room(&env, list.len(), MAX_CHORES);
        let id = next_id(&env);
        list.push_back(Chore { id, child: child.clone(), name: name.clone(), reward, submitted: false });
        save_chores(&env, &list);
        ChorePosted { child, id, name, reward }.publish(&env);
        id
    }

    /// Pays for a chore that the child has finished, and takes it off the list.
    pub fn approve_chore(env: Env, chore_id: u32) {
        need_parent(&env);
        let Chore { id, child, name, reward, .. } = take_chore(&env, chore_id, true);
        pay_from_pot(&env, &child, reward);
        ChoreApproved { child, id, name, reward }.publish(&env);
    }

    /// Sends a chore back to the child, who can finish it and submit it again.
    pub fn reject_chore(env: Env, chore_id: u32) {
        need_parent(&env);
        let mut list = chores(&env);
        let (at, mut chore) = find_chore(&env, &list, chore_id);
        if !chore.submitted {
            panic_with_error!(&env, Error::NotSubmitted);
        }
        chore.submitted = false;
        list.set(at, chore.clone());
        save_chores(&env, &list);
        ChoreRejected { child: chore.child, id: chore.id, name: chore.name }.publish(&env);
    }

    pub fn remove_chore(env: Env, chore_id: u32) {
        need_parent(&env);
        let Chore { id, child, name, .. } = take_chore(&env, chore_id, false);
        ChoreRemoved { child, id, name }.publish(&env);
    }

    /// Opens a goal before it has been reached. The child can then move the money back to their wallet.
    pub fn release_goal(env: Env, child: Address, goal_id: u32) {
        need_parent(&env);
        let mut record = load(&env, &child);
        let (at, mut goal) = find_goal(&env, &record, goal_id);
        goal.released = true;
        record.goals.set(at, goal.clone());
        save(&env, &child, &record);
        GoalReleased { child, id: goal.id, name: goal.name }.publish(&env);
    }

    /// Chooses what a child receives for passing a lesson. Zero means that there is only a badge.
    pub fn set_bonus(env: Env, lesson_id: u32, bonus: i128) {
        need_parent(&env);
        if bonus < 0 {
            panic_with_error!(&env, Error::BadAmount);
        }
        let mut list = lessons(&env);
        let mut lesson = find_lesson(&env, &list, lesson_id);
        lesson.bonus = bonus;
        list.set(lesson_id, lesson);
        env.storage().instance().set(&Key::Lessons, &list);
        BonusSet { lesson: lesson_id, bonus }.publish(&env);
    }

    // The child has to approve the functions below. `pocket_account` lets a child do that alone, unless it is frozen.

    /// Says that a chore is finished and ready for the parent to check.
    pub fn submit_chore(env: Env, child: Address, chore_id: u32) {
        child.require_auth();
        let mut list = chores(&env);
        let (at, mut chore) = find_chore(&env, &list, chore_id);
        if chore.child != child {
            panic_with_error!(&env, Error::NoSuchChore);
        }
        if chore.submitted {
            panic_with_error!(&env, Error::AlreadySubmitted);
        }
        chore.submitted = true;
        list.set(at, chore.clone());
        save_chores(&env, &list);
        ChoreSubmitted { child, id: chore.id, name: chore.name }.publish(&env);
    }

    /// Returns the number of the new goal.
    pub fn create_goal(env: Env, child: Address, name: String, target: i128) -> u32 {
        child.require_auth();
        let mut record = load(&env, &child);
        need_name(&env, &name);
        need_positive(&env, target);
        need_room(&env, record.goals.len(), MAX_GOALS);
        let id = next_id(&env);
        record.goals.push_back(Goal { id, name: name.clone(), target, saved: 0, released: false });
        save(&env, &child, &record);
        GoalCreated { child, id, name, target }.publish(&env);
        id
    }

    /// Moves money from the child's wallet into a goal, and never more than the goal still needs. Returns what was moved.
    pub fn deposit_goal(env: Env, child: Address, goal_id: u32, amount: i128) -> i128 {
        child.require_auth();
        need_positive(&env, amount);
        let mut record = load(&env, &child);
        let (at, mut goal) = find_goal(&env, &record, goal_id);
        let amount = amount.min(goal.target - goal.saved);
        if amount == 0 {
            panic_with_error!(&env, Error::GoalFull);
        }
        goal.saved += amount;
        record.goals.set(at, goal.clone());

        let week = this_week(&env);
        if record.saved_week != week {
            record.streak = if record.saved_week + 1 == week { record.streak + 1 } else { 1 };
            record.saved_week = week;
        }
        save(&env, &child, &record);
        env.storage().instance().set(&Key::Saved, &(saved(&env) + amount));
        token(&env).transfer(&child, &env.current_contract_address(), &amount);
        GoalDeposited { child, id: goal.id, name: goal.name, amount, saved: goal.saved, streak: record.streak }.publish(&env);
        amount
    }

    /// Moves the money in a goal back to the child's wallet and closes the goal. Returns what was moved.
    /// This needs a goal that was reached, one that the parent opened early, or one that is empty.
    pub fn withdraw_goal(env: Env, child: Address, goal_id: u32) -> i128 {
        child.require_auth();
        let mut record = load(&env, &child);
        let (at, goal) = find_goal(&env, &record, goal_id);
        if goal.saved < goal.target && !goal.released && goal.saved > 0 {
            panic_with_error!(&env, Error::GoalLocked);
        }
        record.goals.remove(at);
        save(&env, &child, &record);
        let amount = goal.saved;
        if amount > 0 {
            env.storage().instance().set(&Key::Saved, &(saved(&env) - amount));
            token(&env).transfer(&env.current_contract_address(), &child, &amount);
        }
        GoalWithdrawn { child, id: goal.id, name: goal.name, amount }.publish(&env);
        amount
    }

    /// Gives a badge for the right answers, and the bonus if the parent set one. If the pot is short, the child receives
    /// what is left. Returns the bonus that was paid.
    ///
    /// The hashes are public and each quiz has only 27 possible answers, so a determined child could look them up. A
    /// badge shows effort, and the parent should keep the bonus small.
    pub fn complete_lesson(env: Env, child: Address, lesson_id: u32, answers_hash: BytesN<32>) -> i128 {
        child.require_auth();
        let mut record = load(&env, &child);
        let lesson = find_lesson(&env, &lessons(&env), lesson_id);
        if record.badges.contains(lesson_id) {
            panic_with_error!(&env, Error::AlreadyPassed);
        }
        if lesson.answers_hash != answers_hash {
            panic_with_error!(&env, Error::WrongAnswers);
        }
        record.badges.push_back(lesson_id);
        save(&env, &child, &record);
        let bonus = lesson.bonus.min(pot(&env));
        if bonus > 0 {
            pay_from_pot(&env, &child, bonus);
        }
        LessonPassed { child, lesson: lesson_id, bonus }.publish(&env);
        bonus
    }
}

fn need_parent(env: &Env) {
    parent(env).require_auth();
    renew(env);
}

fn need_positive(env: &Env, amount: i128) {
    if amount <= 0 {
        panic_with_error!(env, Error::BadAmount);
    }
}

fn need_name(env: &Env, name: &String) {
    if name.is_empty() || name.len() > MAX_NAME {
        panic_with_error!(env, Error::BadName);
    }
}

fn need_room(env: &Env, len: u32, most: u32) {
    if len >= most {
        panic_with_error!(env, Error::TooMany);
    }
}

fn parent(env: &Env) -> Address {
    env.storage().instance().get(&Key::Parent).unwrap()
}

fn token(env: &Env) -> TokenClient<'_> {
    TokenClient::new(env, &env.storage().instance().get(&Key::Token).unwrap())
}

fn children(env: &Env) -> Vec<Address> {
    env.storage().instance().get(&Key::Children).unwrap_or(Vec::new(env))
}

fn lessons(env: &Env) -> Vec<Lesson> {
    env.storage().instance().get(&Key::Lessons).unwrap()
}

fn saved(env: &Env) -> i128 {
    env.storage().instance().get(&Key::Saved).unwrap_or(0)
}

fn pot(env: &Env) -> i128 {
    token(env).balance(&env.current_contract_address()) - saved(env)
}

/// Every payment that is not a child's own savings goes through here, so the savings are always left alone.
fn pay_from_pot(env: &Env, to: &Address, amount: i128) {
    if amount > pot(env) {
        panic_with_error!(env, Error::PotTooSmall);
    }
    token(env).transfer(&env.current_contract_address(), to, &amount);
}

fn load(env: &Env, child: &Address) -> Child {
    match env.storage().persistent().get(&Key::Child(child.clone())) {
        Some(record) => record,
        None => panic_with_error!(env, Error::UnknownChild),
    }
}

fn save(env: &Env, child: &Address, record: &Child) {
    let key = Key::Child(child.clone());
    env.storage().persistent().set(&key, record);
    env.storage().persistent().extend_ttl(&key, RENEW_BELOW, KEEP_FOR);
    renew(env);
}

fn chores(env: &Env) -> Vec<Chore> {
    env.storage().persistent().get(&Key::Chores).unwrap_or(Vec::new(env))
}

fn save_chores(env: &Env, list: &Vec<Chore>) {
    env.storage().persistent().set(&Key::Chores, list);
    env.storage().persistent().extend_ttl(&Key::Chores, RENEW_BELOW, KEEP_FOR);
    renew(env);
}

fn find_chore(env: &Env, list: &Vec<Chore>, id: u32) -> (u32, Chore) {
    match (0u32..).zip(list.iter()).find(|(_, chore)| chore.id == id) {
        Some(found) => found,
        None => panic_with_error!(env, Error::NoSuchChore),
    }
}

fn take_chore(env: &Env, id: u32, must_be_submitted: bool) -> Chore {
    let mut list = chores(env);
    let (at, chore) = find_chore(env, &list, id);
    if must_be_submitted && !chore.submitted {
        panic_with_error!(env, Error::NotSubmitted);
    }
    list.remove(at);
    save_chores(env, &list);
    chore
}

fn find_goal(env: &Env, record: &Child, id: u32) -> (u32, Goal) {
    match (0u32..).zip(record.goals.iter()).find(|(_, goal)| goal.id == id) {
        Some(found) => found,
        None => panic_with_error!(env, Error::NoSuchGoal),
    }
}

fn find_lesson(env: &Env, list: &Vec<Lesson>, id: u32) -> Lesson {
    match list.get(id) {
        Some(lesson) => lesson,
        None => panic_with_error!(env, Error::NoSuchLesson),
    }
}

/// Chores and goals share one count, so a number never means two things. The first one is 1.
fn next_id(env: &Env) -> u32 {
    let id = env.storage().instance().get(&Key::NextId).unwrap_or(1u32);
    env.storage().instance().set(&Key::NextId, &(id + 1));
    id
}

/// Counts the weeks since 1970. A week starts on Monday at midnight UTC, and 1 January 1970 was a Thursday.
fn this_week(env: &Env) -> u64 {
    (env.ledger().timestamp() / DAY + 3) / 7
}

/// Stellar archives data that nobody uses for a long time. This keeps a family that is in use from being archived.
fn renew(env: &Env) {
    env.storage().instance().extend_ttl(RENEW_BELOW, KEEP_FOR);
}

#[cfg(test)]
mod test;
