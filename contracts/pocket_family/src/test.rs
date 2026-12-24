extern crate std;
use super::*;
use soroban_sdk::{
    testutils::{
        storage::{Instance as _, Persistent as _},
        Address as _, Events as _, Ledger as _,
    },
    token::StellarAssetClient,
};

const MONDAY: u64 = 20_003 * DAY; // This is Monday 7 October 2024.
const WEEK: u64 = 7 * DAY;

struct Test {
    env: Env,
    f: PocketFamilyClient<'static>,
    id: Address,
    token: TokenClient<'static>,
    parent: Address,
    amara: Address,
    tobi: Address,
}

impl Test {
    /// Makes a family with 1,000 in the pot and two children who have 100 each.
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(MONDAY);
        let asset = env.register_stellar_asset_contract_v2(Address::generate(&env)).address();
        let [parent, amara, tobi] = [(); 3].map(|_| Address::generate(&env));
        let hashes = Vec::from_array(&env, [hash(&env, 0), hash(&env, 1)]);
        let id = env.register(PocketFamily, (parent.clone(), asset.clone(), hashes));
        let mint = StellarAssetClient::new(&env, &asset);
        mint.mint(&parent, &1_000);
        mint.mint(&amara, &100);
        mint.mint(&tobi, &100);
        let f = PocketFamilyClient::new(&env, &id);
        f.fund(&parent, &1_000);
        f.add_child(&amara);
        f.add_child(&tobi);
        Self { token: TokenClient::new(&env, &asset), env, f, id, parent, amara, tobi }
    }

    fn text(&self, s: &str) -> String {
        String::from_str(&self.env, s)
    }
    fn chore(&self, reward: i128) -> u32 {
        self.f.post_chore(&self.amara, &self.text("Wash the dishes"), &reward)
    }
    fn goal(&self, target: i128) -> u32 {
        self.f.create_goal(&self.amara, &self.text("Football boots"), &target)
    }
    fn later(&self, seconds: u64) {
        self.env.ledger().with_mut(|l| l.timestamp += seconds);
    }
    fn has(&self, who: &Address) -> i128 {
        self.token.balance(who)
    }
    fn streak(&self) -> u32 {
        self.f.child(&self.amara).streak
    }
}

fn hash(env: &Env, lesson: u8) -> BytesN<32> {
    env.crypto().sha256(&soroban_sdk::Bytes::from_array(env, &[lesson, 1, 1, 0])).to_bytes()
}

/// Checks that a call was refused for the reason that is given.
macro_rules! refused {
    ($call:expr, $error:ident) => {
        assert_eq!($call.err().expect("the call was allowed"), Ok(Error::$error.into()))
    };
}

#[test]
fn starts_empty_and_keeps_the_pot_apart_from_savings() {
    let t = Test::new();
    let goal = t.goal(80);
    t.f.deposit_goal(&t.amara, &goal, &60);
    let family = t.f.family();
    assert_eq!((family.pot, family.saved), (1_000, 60));
    assert_eq!((family.parent, family.token), (t.parent.clone(), t.token.address.clone()));
    assert_eq!(family.children, Vec::from_array(&t.env, [t.amara.clone(), t.tobi.clone()]));

    // The parent can take the whole pot, but not one coin of the savings.
    refused!(t.f.try_withdraw(&t.parent, &1_001), PotTooSmall);
    t.f.withdraw(&t.parent, &1_000);
    refused!(t.f.try_withdraw(&t.parent, &1), PotTooSmall);
    assert_eq!((t.has(&t.parent), t.has(&t.id)), (1_000, 60));

    // A plain transfer counts as pot money.
    t.token.transfer(&t.parent, &t.id, &5);
    assert_eq!(t.f.family().pot, 5);
}

#[test]
fn the_right_person_has_to_approve() {
    let t = Test::new();
    let (chore, other) = (t.chore(10), t.chore(10));
    let goal = t.goal(50);
    let approved_by = |who: &Address, name: &str| {
        let auths = t.env.auths();
        assert_eq!(auths.len(), 1, "{name}");
        assert_eq!(&auths[0].0, who, "{name}");
    };
    t.f.submit_chore(&t.amara, &chore);
    approved_by(&t.amara, "submit_chore");
    t.f.reject_chore(&chore);
    approved_by(&t.parent, "reject_chore");
    t.f.submit_chore(&t.amara, &chore);
    t.f.approve_chore(&chore);
    approved_by(&t.parent, "approve_chore");
    t.f.remove_chore(&other);
    approved_by(&t.parent, "remove_chore");
    t.chore(10);
    approved_by(&t.parent, "post_chore");
    t.goal(50);
    approved_by(&t.amara, "create_goal");
    t.f.deposit_goal(&t.amara, &goal, &20);
    approved_by(&t.amara, "deposit_goal");
    t.f.release_goal(&t.amara, &goal);
    approved_by(&t.parent, "release_goal");
    t.f.withdraw_goal(&t.amara, &goal);
    approved_by(&t.amara, "withdraw_goal");
    t.f.set_bonus(&0, &5);
    approved_by(&t.parent, "set_bonus");
    t.f.complete_lesson(&t.amara, &0, &hash(&t.env, 0));
    approved_by(&t.amara, "complete_lesson");
    t.f.set_allowance(&t.amara, &10, &WEEK, &MONDAY);
    approved_by(&t.parent, "set_allowance");
    t.f.add_child(&Address::generate(&t.env));
    approved_by(&t.parent, "add_child");
    t.f.withdraw(&t.parent, &1);
    approved_by(&t.parent, "withdraw");
    t.f.fund(&t.tobi, &1);
    approved_by(&t.tobi, "fund");
    t.f.pay_allowance(&t.amara);
    assert!(t.env.auths().is_empty(), "Nobody has to approve an allowance that is due.");
}

#[test]
fn nothing_works_without_approval() {
    let t = Test::new();
    let chore = t.chore(10);
    let goal = t.goal(50);
    t.f.submit_chore(&t.amara, &chore);
    t.env.set_auths(&[]);
    let (f, a, name) = (&t.f, &t.amara, t.text("Something"));
    assert!(f.try_fund(&t.tobi, &1).is_err());
    assert!(f.try_withdraw(a, &1).is_err());
    assert!(f.try_add_child(&Address::generate(&t.env)).is_err());
    assert!(f.try_set_allowance(a, &1, &WEEK, &MONDAY).is_err());
    assert!(f.try_post_chore(a, &name, &1).is_err());
    assert!(f.try_approve_chore(&chore).is_err());
    assert!(f.try_reject_chore(&chore).is_err());
    assert!(f.try_remove_chore(&chore).is_err());
    assert!(f.try_submit_chore(a, &chore).is_err());
    assert!(f.try_create_goal(a, &name, &1).is_err());
    assert!(f.try_deposit_goal(a, &goal, &1).is_err());
    assert!(f.try_release_goal(a, &goal).is_err());
    assert!(f.try_withdraw_goal(a, &goal).is_err());
    assert!(f.try_set_bonus(&0, &1).is_err());
    assert!(f.try_complete_lesson(a, &0, &hash(&t.env, 0)).is_err());
    assert_eq!((t.has(a), f.family().pot), (100, 1_000));
}

#[test]
fn only_children_in_the_family_can_take_part() {
    let t = Test::new();
    let (stranger, name) = (Address::generate(&t.env), t.text("Something"));
    refused!(t.f.try_child(&stranger), UnknownChild);
    refused!(t.f.try_pay_allowance(&stranger), UnknownChild);
    refused!(t.f.try_set_allowance(&stranger, &1, &WEEK, &MONDAY), UnknownChild);
    refused!(t.f.try_post_chore(&stranger, &name, &1), UnknownChild);
    refused!(t.f.try_create_goal(&stranger, &name, &1), UnknownChild);
    refused!(t.f.try_complete_lesson(&stranger, &0, &hash(&t.env, 0)), UnknownChild);
    refused!(t.f.try_add_child(&t.amara), AlreadyAdded);
}

#[test]
fn allowance_arrives_once_in_each_period() {
    let t = Test::new();
    refused!(t.f.try_pay_allowance(&t.amara), NotDue); // There is no allowance yet.
    t.f.set_allowance(&t.amara, &10, &WEEK, &(MONDAY + DAY));
    refused!(t.f.try_pay_allowance(&t.amara), NotDue);
    t.later(DAY - 1);
    refused!(t.f.try_pay_allowance(&t.amara), NotDue);
    t.later(1);
    t.f.pay_allowance(&t.amara);
    assert_eq!(t.has(&t.amara), 110);
    refused!(t.f.try_pay_allowance(&t.amara), NotDue);

    // Two missed weeks can be paid one after the other, and the schedule does not drift.
    t.later(2 * WEEK + 5);
    t.f.pay_allowance(&t.amara);
    t.f.pay_allowance(&t.amara);
    refused!(t.f.try_pay_allowance(&t.amara), NotDue);
    assert_eq!(t.has(&t.amara), 130);
    assert_eq!(t.f.child(&t.amara).allowance.next_at, MONDAY + DAY + 3 * WEEK);

    t.f.set_allowance(&t.amara, &0, &0, &0);
    t.later(WEEK);
    refused!(t.f.try_pay_allowance(&t.amara), NotDue);
}

#[test]
fn an_allowance_waits_until_the_pot_can_pay_it() {
    let t = Test::new();
    t.f.set_allowance(&t.amara, &600, &WEEK, &MONDAY);
    t.f.set_allowance(&t.tobi, &600, &WEEK, &MONDAY);
    t.f.pay_allowance(&t.amara);
    refused!(t.f.try_pay_allowance(&t.tobi), PotTooSmall);
    assert_eq!(t.f.child(&t.tobi).allowance.next_at, MONDAY);
    t.f.fund(&t.amara, &200);
    t.f.pay_allowance(&t.tobi);
    assert_eq!(t.has(&t.tobi), 700);
}

#[test]
fn an_allowance_needs_a_sensible_schedule() {
    let t = Test::new();
    refused!(t.f.try_set_allowance(&t.amara, &-1, &WEEK, &MONDAY), BadAmount);
    refused!(t.f.try_set_allowance(&t.amara, &1, &(DAY - 1), &MONDAY), BadSchedule);
    refused!(t.f.try_set_allowance(&t.amara, &1, &WEEK, &(MONDAY - WEEK)), BadSchedule);
    refused!(t.f.try_set_allowance(&t.amara, &1, &WEEK, &u64::MAX), BadSchedule);
    t.f.set_allowance(&t.amara, &1, &WEEK, &(MONDAY - WEEK + 1));
}

#[test]
fn a_chore_pays_after_the_parent_checks_it() {
    let t = Test::new();
    let chore = t.chore(20);
    assert_eq!(t.f.chores().len(), 1);
    refused!(t.f.try_approve_chore(&chore), NotSubmitted);
    refused!(t.f.try_reject_chore(&chore), NotSubmitted);
    refused!(t.f.try_submit_chore(&t.tobi, &chore), NoSuchChore); // It belongs to Amara.
    t.f.submit_chore(&t.amara, &chore);
    refused!(t.f.try_submit_chore(&t.amara, &chore), AlreadySubmitted);
    t.f.reject_chore(&chore);
    assert_eq!(t.has(&t.amara), 100);
    t.f.submit_chore(&t.amara, &chore);
    t.f.approve_chore(&chore);
    assert_eq!((t.has(&t.amara), t.f.family().pot), (120, 980));
    assert!(t.f.chores().is_empty());
    refused!(t.f.try_approve_chore(&chore), NoSuchChore); // It cannot be paid twice.
}

#[test]
fn a_chore_stays_on_the_list_when_the_pot_is_short() {
    let t = Test::new();
    let chore = t.chore(1_001);
    t.f.submit_chore(&t.amara, &chore);
    refused!(t.f.try_approve_chore(&chore), PotTooSmall);
    assert!(t.f.chores().get(0).unwrap().submitted);
    t.f.remove_chore(&chore);
    assert!(t.f.chores().is_empty());
}

#[test]
fn a_goal_stays_locked_until_it_is_reached() {
    let t = Test::new();
    let goal = t.goal(50);
    assert_eq!(t.f.deposit_goal(&t.amara, &goal, &30), 30);
    refused!(t.f.try_withdraw_goal(&t.amara, &goal), GoalLocked);
    refused!(t.f.try_withdraw_goal(&t.tobi, &goal), NoSuchGoal); // It belongs to Amara.
    refused!(t.f.try_deposit_goal(&t.tobi, &goal, &1), NoSuchGoal);
    assert_eq!(t.f.deposit_goal(&t.amara, &goal, &30), 20); // Only 20 more was needed.
    refused!(t.f.try_deposit_goal(&t.amara, &goal, &1), GoalFull);
    assert_eq!((t.has(&t.amara), t.f.family().saved), (50, 50));
    assert_eq!(t.f.withdraw_goal(&t.amara, &goal), 50);
    assert_eq!((t.has(&t.amara), t.f.family().saved, t.f.family().pot), (100, 0, 1_000));
    refused!(t.f.try_withdraw_goal(&t.amara, &goal), NoSuchGoal); // It cannot be paid twice.
}

#[test]
fn a_parent_can_open_a_goal_early() {
    let t = Test::new();
    let goal = t.goal(50);
    t.f.deposit_goal(&t.amara, &goal, &30);
    refused!(t.f.try_release_goal(&t.tobi, &goal), NoSuchGoal);
    t.f.release_goal(&t.amara, &goal);
    assert_eq!(t.f.withdraw_goal(&t.amara, &goal), 30);
    assert_eq!(t.has(&t.amara), 100);
}

#[test]
fn an_empty_goal_can_be_closed() {
    let t = Test::new();
    let goal = t.goal(50);
    assert_eq!(t.f.withdraw_goal(&t.amara, &goal), 0);
    assert!(t.f.child(&t.amara).goals.is_empty());
}

#[test]
fn a_child_cannot_save_more_than_they_have() {
    let t = Test::new();
    let goal = t.goal(500);
    assert!(t.f.try_deposit_goal(&t.amara, &goal, &101).is_err());
    assert_eq!((t.f.family().saved, t.streak()), (0, 0));
}

#[test]
fn a_streak_counts_weeks_in_a_row() {
    let t = Test::new();
    let goal = t.goal(90);
    let save = || t.f.deposit_goal(&t.amara, &goal, &1);
    assert_eq!(t.streak(), 0);
    save();
    save();
    assert_eq!(t.streak(), 1); // Two deposits in one week count once.
    t.later(WEEK - 1); // This is the last second of Sunday.
    save();
    assert_eq!(t.streak(), 1);
    t.later(1); // This is Monday.
    save();
    assert_eq!(t.streak(), 2);
    t.later(2 * WEEK - 1); // The next week is still running, so the streak is safe.
    assert_eq!(t.streak(), 2);
    t.later(1); // A full week has now passed without saving.
    assert_eq!(t.streak(), 0);
    save();
    assert_eq!(t.streak(), 1);
}

#[test]
fn a_lesson_gives_one_badge_and_one_bonus() {
    let t = Test::new();
    t.f.set_bonus(&0, &15);
    refused!(t.f.try_complete_lesson(&t.amara, &0, &hash(&t.env, 1)), WrongAnswers);
    assert_eq!(t.f.complete_lesson(&t.amara, &0, &hash(&t.env, 0)), 15);
    refused!(t.f.try_complete_lesson(&t.amara, &0, &hash(&t.env, 0)), AlreadyPassed);
    assert_eq!(t.f.complete_lesson(&t.amara, &1, &hash(&t.env, 1)), 0); // No bonus was set for this one.
    assert_eq!(t.f.child(&t.amara).badges, Vec::from_array(&t.env, [0, 1]));
    assert_eq!((t.has(&t.amara), t.f.family().pot), (115, 985));
    refused!(t.f.try_complete_lesson(&t.amara, &2, &hash(&t.env, 2)), NoSuchLesson);
    refused!(t.f.try_set_bonus(&2, &1), NoSuchLesson);
    refused!(t.f.try_set_bonus(&0, &-1), BadAmount);
}

#[test]
fn a_badge_still_arrives_when_the_pot_is_short() {
    let t = Test::new();
    let goal = t.goal(50);
    t.f.deposit_goal(&t.amara, &goal, &40);
    t.f.set_bonus(&0, &15);
    t.f.set_bonus(&1, &15);
    t.f.withdraw(&t.parent, &990);
    assert_eq!(t.f.complete_lesson(&t.amara, &0, &hash(&t.env, 0)), 10);
    assert_eq!(t.f.complete_lesson(&t.amara, &1, &hash(&t.env, 1)), 0);
    assert_eq!((t.f.family().pot, t.f.family().saved, t.has(&t.id)), (0, 40, 40));
}

#[test]
fn amounts_and_names_are_checked() {
    let t = Test::new();
    let (goal, name) = (t.goal(50), t.text("Something"));
    for amount in [0, -1] {
        refused!(t.f.try_fund(&t.parent, &amount), BadAmount);
        refused!(t.f.try_withdraw(&t.parent, &amount), BadAmount);
        refused!(t.f.try_post_chore(&t.amara, &name, &amount), BadAmount);
        refused!(t.f.try_create_goal(&t.amara, &name, &amount), BadAmount);
        refused!(t.f.try_deposit_goal(&t.amara, &goal, &amount), BadAmount);
    }
    for bad in ["", &"a".repeat(61)] {
        refused!(t.f.try_post_chore(&t.amara, &t.text(bad), &1), BadName);
        refused!(t.f.try_create_goal(&t.amara, &t.text(bad), &1), BadName);
    }
    t.f.create_goal(&t.amara, &t.text(&"a".repeat(60)), &1);
}

#[test]
fn the_lists_stay_small() {
    let t = Test::new();
    t.env.cost_estimate().budget().reset_unlimited();
    for _ in 0..MAX_CHORES {
        t.chore(1);
    }
    refused!(t.f.try_post_chore(&t.amara, &t.text("One more"), &1), TooMany);
    for _ in 0..MAX_GOALS {
        t.goal(1);
    }
    refused!(t.f.try_create_goal(&t.amara, &t.text("One more"), &1), TooMany);
    for _ in 2..MAX_CHILDREN {
        t.f.add_child(&Address::generate(&t.env));
    }
    refused!(t.f.try_add_child(&Address::generate(&t.env)), TooMany);
}

#[test]
fn numbers_are_never_used_twice() {
    let t = Test::new();
    let (chore, goal) = (t.chore(1), t.goal(1));
    t.f.remove_chore(&chore);
    t.f.withdraw_goal(&t.amara, &goal);
    assert_eq!((chore, goal, t.chore(1), t.goal(1)), (1, 2, 3, 4));
}

#[test]
fn every_action_leaves_an_event() {
    let t = Test::new();
    let seen = |name: &str| {
        let events = t.env.events().all().filter_by_contract(&t.id);
        assert_eq!(events.events().len(), 1, "{name}");
        assert!(std::format!("{:?}", events.events()[0]).contains(name), "{name}");
    };
    t.f.fund(&t.tobi, &1);
    seen("pot_funded");
    t.f.withdraw(&t.tobi, &1);
    seen("pot_withdrawn");
    t.f.add_child(&Address::generate(&t.env));
    seen("child_added");
    t.f.set_allowance(&t.amara, &1, &WEEK, &MONDAY);
    seen("allowance_set");
    t.f.pay_allowance(&t.amara);
    seen("allowance_paid");
    let chore = t.chore(1);
    seen("chore_posted");
    t.f.submit_chore(&t.amara, &chore);
    seen("chore_submitted");
    t.f.reject_chore(&chore);
    seen("chore_rejected");
    t.f.submit_chore(&t.amara, &chore);
    t.f.approve_chore(&chore);
    seen("chore_approved");
    let chore = t.chore(1);
    t.f.remove_chore(&chore);
    seen("chore_removed");
    let goal = t.goal(5);
    seen("goal_created");
    t.f.deposit_goal(&t.amara, &goal, &1);
    seen("goal_deposited");
    t.f.release_goal(&t.amara, &goal);
    seen("goal_released");
    t.f.withdraw_goal(&t.amara, &goal);
    seen("goal_withdrawn");
    t.f.set_bonus(&0, &1);
    seen("bonus_set");
    t.f.complete_lesson(&t.amara, &0, &hash(&t.env, 0));
    seen("lesson_passed");
}

#[test]
fn a_family_in_use_is_kept_for_ninety_days() {
    let t = Test::new();
    t.chore(1);
    t.env.as_contract(&t.id, || {
        assert_eq!(t.env.storage().instance().get_ttl(), KEEP_FOR);
        assert_eq!(t.env.storage().persistent().get_ttl(&Key::Child(t.amara.clone())), KEEP_FOR);
        assert_eq!(t.env.storage().persistent().get_ttl(&Key::Chores), KEEP_FOR);
    });
}
