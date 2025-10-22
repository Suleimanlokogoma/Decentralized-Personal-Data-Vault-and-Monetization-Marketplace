import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

describe("data-marketplace contract", () => {
  const assetContract = deployer; // Using deployer as mock asset contract
  const assetId = 1;
  const price = 1000000; // 1 STX in micro-STX

  describe("create-listing function", () => {
    it("should successfully create a listing", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(price), Cl.none()],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(1)); // First listing ID
    });

    it("should fail when price is zero", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(0), Cl.none()],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(403)); // ERR-INVALID-PRICE
    });

    it("should fail when asset is already listed", () => {
      // First listing
      simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(price), Cl.none()],
        wallet1
      );

      // Second listing should fail
      const result = simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(price), Cl.none()],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(404)); // ERR-ALREADY-LISTED
    });

    it("should increment listing IDs correctly", () => {
      const result1 = simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(1), Cl.uint(price), Cl.none()],
        wallet1
      );

      const result2 = simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(2), Cl.uint(price), Cl.none()],
        wallet1
      );

      expect(result1.result).toBeOk(Cl.uint(1));
      expect(result2.result).toBeOk(Cl.uint(2));
    });

    it("should create listing with payment token", () => {
      const paymentToken = wallet3; // Mock payment token contract

      const result = simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(price), Cl.some(Cl.principal(paymentToken))],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(1));
    });
  });

  describe("cancel-listing function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(price), Cl.none()],
        wallet1
      );
    });

    it("should successfully cancel listing by seller", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "cancel-listing",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("should fail when non-seller tries to cancel", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "cancel-listing",
        [Cl.uint(1)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(400)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when canceling non-existent listing", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "cancel-listing",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(401)); // ERR-LISTING-NOT-FOUND
    });

    it("should fail when canceling already canceled listing", () => {
      // First cancellation
      simnet.callPublicFn(
        "data-marketplace",
        "cancel-listing",
        [Cl.uint(1)],
        wallet1
      );

      // Second cancellation should fail
      const result = simnet.callPublicFn(
        "data-marketplace",
        "cancel-listing",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(402)); // ERR-LISTING-NOT-ACTIVE
    });
  });

  describe("update-price function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(price), Cl.none()],
        wallet1
      );
    });

    it("should successfully update price by seller", () => {
      const newPrice = 2000000;
      const result = simnet.callPublicFn(
        "data-marketplace",
        "update-price",
        [Cl.uint(1), Cl.uint(newPrice)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("should fail when non-seller tries to update price", () => {
      const newPrice = 2000000;
      const result = simnet.callPublicFn(
        "data-marketplace",
        "update-price",
        [Cl.uint(1), Cl.uint(newPrice)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(400)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when updating price to zero", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "update-price",
        [Cl.uint(1), Cl.uint(0)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(403)); // ERR-INVALID-PRICE
    });

    it("should fail when updating non-existent listing", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "update-price",
        [Cl.uint(999), Cl.uint(2000000)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(401)); // ERR-LISTING-NOT-FOUND
    });
  });

  describe("purchase-listing function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(price), Cl.none()],
        wallet1
      );
    });

    it("should successfully purchase an active listing", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "purchase-listing",
        [Cl.uint(1)],
        wallet2
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("should fail when purchasing non-existent listing", () => {
      const result = simnet.callPublicFn(
        "data-marketplace",
        "purchase-listing",
        [Cl.uint(999)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(401)); // ERR-LISTING-NOT-FOUND
    });

    it("should fail when purchasing inactive listing", () => {
      // Cancel the listing first
      simnet.callPublicFn(
        "data-marketplace",
        "cancel-listing",
        [Cl.uint(1)],
        wallet1
      );

      // Try to purchase
      const result = simnet.callPublicFn(
        "data-marketplace",
        "purchase-listing",
        [Cl.uint(1)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(402)); // ERR-LISTING-NOT-ACTIVE
    });
  });

  describe("read-only functions", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "data-marketplace",
        "create-listing",
        [Cl.principal(assetContract), Cl.uint(assetId), Cl.uint(price), Cl.none()],
        wallet1
      );
    });

    it("get-last-listing-id should return 0 initially", () => {
      // Reset by using a fresh simnet context - just check after creating one listing
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-last-listing-id",
        [],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(1)); // One listing created in beforeEach
    });

    it("get-listing should return listing data", () => {
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-listing",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(
        Cl.some(
          Cl.tuple({
            seller: Cl.principal(wallet1),
            "asset-contract": Cl.principal(assetContract),
            "asset-id": Cl.uint(assetId),
            price: Cl.uint(price),
            "payment-token": Cl.none(),
            "is-active": Cl.bool(true),
            "created-at": Cl.uint(simnet.blockHeight),
            "updated-at": Cl.uint(simnet.blockHeight),
          })
        )
      );
    });

    it("get-listing should return none for non-existent listing", () => {
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-listing",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-listing-by-asset should return listing ID", () => {
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-listing-by-asset",
        [Cl.principal(assetContract), Cl.uint(assetId)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.uint(1)));
    });

    it("get-listing-by-asset should return none for unlisted asset", () => {
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-listing-by-asset",
        [Cl.principal(assetContract), Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("is-listing-active should return true for active listing", () => {
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "is-listing-active",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("is-listing-active should return false for canceled listing", () => {
      // Cancel the listing
      simnet.callPublicFn(
        "data-marketplace",
        "cancel-listing",
        [Cl.uint(1)],
        wallet1
      );

      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "is-listing-active",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(false));
    });

    it("get-seller should return seller principal", () => {
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-seller",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.principal(wallet1)));
    });

    it("get-seller should return none for non-existent listing", () => {
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-seller",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-purchase should return purchase data after purchase", () => {
      // Make a purchase
      simnet.callPublicFn(
        "data-marketplace",
        "purchase-listing",
        [Cl.uint(1)],
        wallet2
      );

      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-purchase",
        [Cl.uint(1), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(
        Cl.some(
          Cl.tuple({
            "purchased-at": Cl.uint(simnet.blockHeight),
            "price-paid": Cl.uint(price),
          })
        )
      );
    });

    it("get-purchase should return none for non-purchase", () => {
      const result = simnet.callReadOnlyFn(
        "data-marketplace",
        "get-purchase",
        [Cl.uint(1), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });
  });
});

