module intent_escrow::intent_escrow {
    use sui::coin::{Self, Coin};
    use sui::balance::{Self, Balance};
    use sui::clock::Clock;
    use sui::event;

    // === Error codes ===
    const ENotOwner: u64 = 0;
    const EIntentNotOpen: u64 = 1;
    const EInsufficientOutput: u64 = 2;
    const EIntentExpired: u64 = 3;
    const EIntentNotExpired: u64 = 4;

    // === Status constants ===
    const STATUS_OPEN: u8 = 0;
    const STATUS_FILLED: u8 = 1;
    const STATUS_CANCELLED: u8 = 2;

    // === Objects ===

    /// Shared object representing a user's swap intent.
    /// Phantom type params allow a single module to handle all token pairs.
    public struct Intent<phantom CoinIn, phantom CoinOut> has key, store {
        id: UID,
        owner: address,
        balance_in: Balance<CoinIn>,
        amount_in: u64,
        min_amount_out: u64,
        expiry_ms: u64,
        status: u8,
    }

    // === Events ===

    public struct IntentCreated has copy, drop {
        intent_id: ID,
        owner: address,
        amount_in: u64,
        min_amount_out: u64,
        expiry_ms: u64,
    }

    public struct IntentFilled has copy, drop {
        intent_id: ID,
        solver: address,
        amount_out: u64,
    }

    public struct IntentCancelled has copy, drop {
        intent_id: ID,
    }

    // === Public functions ===

    /// Create a new swap intent. The user deposits `coin_in` into escrow.
    public fun create_intent<CoinIn, CoinOut>(
        coin_in: Coin<CoinIn>,
        min_amount_out: u64,
        expiry_ms: u64,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        let amount_in = coin::value(&coin_in);
        assert!(expiry_ms > clock.timestamp_ms(), EIntentExpired);

        let intent = Intent<CoinIn, CoinOut> {
            id: object::new(ctx),
            owner: ctx.sender(),
            balance_in: coin::into_balance(coin_in),
            amount_in,
            min_amount_out,
            expiry_ms,
            status: STATUS_OPEN,
        };

        event::emit(IntentCreated {
            intent_id: object::id(&intent),
            owner: ctx.sender(),
            amount_in,
            min_amount_out,
            expiry_ms,
        });

        transfer::share_object(intent);
    }

    /// Solver fills the intent by providing `coin_out`.
    /// Solver receives the escrowed CoinIn; user receives CoinOut.
    public fun fill_intent<CoinIn, CoinOut>(
        intent: &mut Intent<CoinIn, CoinOut>,
        coin_out: Coin<CoinOut>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(intent.status == STATUS_OPEN, EIntentNotOpen);
        assert!(clock.timestamp_ms() <= intent.expiry_ms, EIntentExpired);

        let amount_out = coin::value(&coin_out);
        assert!(amount_out >= intent.min_amount_out, EInsufficientOutput);

        // Transfer output coin to the intent owner
        transfer::public_transfer(coin_out, intent.owner);

        // Withdraw escrowed balance and transfer to solver
        let escrowed = balance::withdraw_all(&mut intent.balance_in);
        let escrowed_coin = coin::from_balance(escrowed, ctx);
        transfer::public_transfer(escrowed_coin, ctx.sender());

        intent.status = STATUS_FILLED;

        event::emit(IntentFilled {
            intent_id: object::id(intent),
            solver: ctx.sender(),
            amount_out,
        });
    }

    /// Owner cancels the intent after expiry and reclaims funds.
    public fun cancel_intent<CoinIn, CoinOut>(
        intent: &mut Intent<CoinIn, CoinOut>,
        clock: &Clock,
        ctx: &mut TxContext,
    ) {
        assert!(intent.status == STATUS_OPEN, EIntentNotOpen);
        assert!(ctx.sender() == intent.owner, ENotOwner);
        assert!(clock.timestamp_ms() > intent.expiry_ms, EIntentNotExpired);

        let escrowed = balance::withdraw_all(&mut intent.balance_in);
        let escrowed_coin = coin::from_balance(escrowed, ctx);
        transfer::public_transfer(escrowed_coin, intent.owner);

        intent.status = STATUS_CANCELLED;

        event::emit(IntentCancelled {
            intent_id: object::id(intent),
        });
    }

    // === Test-only helpers ===

    #[test_only]
    public fun status<CoinIn, CoinOut>(intent: &Intent<CoinIn, CoinOut>): u8 {
        intent.status
    }

    #[test_only]
    public fun amount_in<CoinIn, CoinOut>(intent: &Intent<CoinIn, CoinOut>): u64 {
        intent.amount_in
    }

    #[test_only]
    public fun min_amount_out<CoinIn, CoinOut>(intent: &Intent<CoinIn, CoinOut>): u64 {
        intent.min_amount_out
    }

    #[test_only]
    public fun owner<CoinIn, CoinOut>(intent: &Intent<CoinIn, CoinOut>): address {
        intent.owner
    }

    #[test_only]
    public fun balance_value<CoinIn, CoinOut>(intent: &Intent<CoinIn, CoinOut>): u64 {
        balance::value(&intent.balance_in)
    }
}
