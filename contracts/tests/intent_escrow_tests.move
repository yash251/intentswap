#[test_only]
module intent_escrow::intent_escrow_tests {
    use sui::test_scenario::{Self as ts};
    use sui::coin::{Self};
    use sui::clock::{Self};
    use sui::sui::SUI;
    use intent_escrow::intent_escrow::{Self, Intent};

    public struct USDC has drop {}

    const USER: address = @0xA;
    const SOLVER: address = @0xB;

    #[test]
    fun test_create_intent() {
        let mut scenario = ts::begin(USER);
        let clock = clock::create_for_testing(scenario.ctx());

        let coin_in = coin::mint_for_testing<SUI>(500, scenario.ctx());
        intent_escrow::create_intent<SUI, USDC>(
            coin_in,
            100,
            5000,
            &clock,
            scenario.ctx(),
        );

        scenario.next_tx(USER);
        let intent = scenario.take_shared<Intent<SUI, USDC>>();

        assert!(intent_escrow::status(&intent) == 0);
        assert!(intent_escrow::amount_in(&intent) == 500);
        assert!(intent_escrow::min_amount_out(&intent) == 100);
        assert!(intent_escrow::owner(&intent) == USER);
        assert!(intent_escrow::balance_value(&intent) == 500);

        ts::return_shared(intent);
        clock.destroy_for_testing();
        scenario.end();
    }

    #[test]
    fun test_fill_intent() {
        let mut scenario = ts::begin(USER);
        let clock = clock::create_for_testing(scenario.ctx());

        let coin_in = coin::mint_for_testing<SUI>(500, scenario.ctx());
        intent_escrow::create_intent<SUI, USDC>(
            coin_in,
            100,
            5000,
            &clock,
            scenario.ctx(),
        );

        scenario.next_tx(SOLVER);
        let mut intent = scenario.take_shared<Intent<SUI, USDC>>();
        let coin_out = coin::mint_for_testing<USDC>(150, scenario.ctx());
        intent_escrow::fill_intent<SUI, USDC>(
            &mut intent,
            coin_out,
            &clock,
            scenario.ctx(),
        );

        assert!(intent_escrow::status(&intent) == 1);
        assert!(intent_escrow::balance_value(&intent) == 0);

        ts::return_shared(intent);
        clock.destroy_for_testing();
        scenario.end();
    }

    #[test]
    #[expected_failure]
    fun test_fill_intent_insufficient_output() {
        let mut scenario = ts::begin(USER);
        let clock = clock::create_for_testing(scenario.ctx());

        let coin_in = coin::mint_for_testing<SUI>(500, scenario.ctx());
        intent_escrow::create_intent<SUI, USDC>(
            coin_in,
            100,
            5000,
            &clock,
            scenario.ctx(),
        );

        scenario.next_tx(SOLVER);
        let mut intent = scenario.take_shared<Intent<SUI, USDC>>();
        let coin_out = coin::mint_for_testing<USDC>(50, scenario.ctx());
        intent_escrow::fill_intent<SUI, USDC>(
            &mut intent,
            coin_out,
            &clock,
            scenario.ctx(),
        );

        ts::return_shared(intent);
        clock.destroy_for_testing();
        scenario.end();
    }

    #[test]
    fun test_cancel_intent() {
        let mut scenario = ts::begin(USER);
        let mut clock = clock::create_for_testing(scenario.ctx());

        let coin_in = coin::mint_for_testing<SUI>(500, scenario.ctx());
        intent_escrow::create_intent<SUI, USDC>(
            coin_in,
            100,
            5000,
            &clock,
            scenario.ctx(),
        );

        clock.set_for_testing(6000);

        scenario.next_tx(USER);
        let mut intent = scenario.take_shared<Intent<SUI, USDC>>();
        intent_escrow::cancel_intent<SUI, USDC>(
            &mut intent,
            &clock,
            scenario.ctx(),
        );

        assert!(intent_escrow::status(&intent) == 2);
        assert!(intent_escrow::balance_value(&intent) == 0);

        ts::return_shared(intent);
        clock.destroy_for_testing();
        scenario.end();
    }

    #[test]
    #[expected_failure]
    fun test_cancel_intent_not_owner() {
        let mut scenario = ts::begin(USER);
        let mut clock = clock::create_for_testing(scenario.ctx());

        let coin_in = coin::mint_for_testing<SUI>(500, scenario.ctx());
        intent_escrow::create_intent<SUI, USDC>(
            coin_in,
            100,
            5000,
            &clock,
            scenario.ctx(),
        );

        clock.set_for_testing(6000);

        scenario.next_tx(SOLVER);
        let mut intent = scenario.take_shared<Intent<SUI, USDC>>();
        intent_escrow::cancel_intent<SUI, USDC>(
            &mut intent,
            &clock,
            scenario.ctx(),
        );

        ts::return_shared(intent);
        clock.destroy_for_testing();
        scenario.end();
    }

    #[test]
    #[expected_failure]
    fun test_cancel_intent_not_expired() {
        let mut scenario = ts::begin(USER);
        let clock = clock::create_for_testing(scenario.ctx());

        let coin_in = coin::mint_for_testing<SUI>(500, scenario.ctx());
        intent_escrow::create_intent<SUI, USDC>(
            coin_in,
            100,
            5000,
            &clock,
            scenario.ctx(),
        );

        scenario.next_tx(USER);
        let mut intent = scenario.take_shared<Intent<SUI, USDC>>();
        intent_escrow::cancel_intent<SUI, USDC>(
            &mut intent,
            &clock,
            scenario.ctx(),
        );

        ts::return_shared(intent);
        clock.destroy_for_testing();
        scenario.end();
    }

    #[test]
    #[expected_failure]
    fun test_fill_already_filled() {
        let mut scenario = ts::begin(USER);
        let clock = clock::create_for_testing(scenario.ctx());

        let coin_in = coin::mint_for_testing<SUI>(500, scenario.ctx());
        intent_escrow::create_intent<SUI, USDC>(
            coin_in,
            100,
            5000,
            &clock,
            scenario.ctx(),
        );

        scenario.next_tx(SOLVER);
        let mut intent = scenario.take_shared<Intent<SUI, USDC>>();
        let coin_out = coin::mint_for_testing<USDC>(150, scenario.ctx());
        intent_escrow::fill_intent<SUI, USDC>(
            &mut intent,
            coin_out,
            &clock,
            scenario.ctx(),
        );

        let coin_out2 = coin::mint_for_testing<USDC>(200, scenario.ctx());
        intent_escrow::fill_intent<SUI, USDC>(
            &mut intent,
            coin_out2,
            &clock,
            scenario.ctx(),
        );

        ts::return_shared(intent);
        clock.destroy_for_testing();
        scenario.end();
    }

    #[test]
    #[expected_failure]
    fun test_fill_expired_intent() {
        let mut scenario = ts::begin(USER);
        let mut clock = clock::create_for_testing(scenario.ctx());

        let coin_in = coin::mint_for_testing<SUI>(500, scenario.ctx());
        intent_escrow::create_intent<SUI, USDC>(
            coin_in,
            100,
            5000,
            &clock,
            scenario.ctx(),
        );

        clock.set_for_testing(6000);

        scenario.next_tx(SOLVER);
        let mut intent = scenario.take_shared<Intent<SUI, USDC>>();
        let coin_out = coin::mint_for_testing<USDC>(150, scenario.ctx());
        intent_escrow::fill_intent<SUI, USDC>(
            &mut intent,
            coin_out,
            &clock,
            scenario.ctx(),
        );

        ts::return_shared(intent);
        clock.destroy_for_testing();
        scenario.end();
    }
}
