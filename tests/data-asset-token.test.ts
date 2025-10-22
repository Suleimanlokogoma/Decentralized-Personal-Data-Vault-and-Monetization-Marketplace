import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

describe("data-asset-token contract", () => {
  describe("mint-asset function", () => {
    it("should successfully mint a new asset without metadata URI", () => {
      const result = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.none()],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(1));
    });

    it("should successfully mint a new asset with metadata URI", () => {
      const metadataUri = "https://datavault.example/asset/1/metadata.json";
      const result = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.some(Cl.stringUtf8(metadataUri))],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(1));
    });

    it("should increment asset IDs for multiple mints", () => {
      // Mint first asset
      const result1 = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.none()],
        wallet1
      );
      expect(result1.result).toBeOk(Cl.uint(1));

      // Mint second asset
      const result2 = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(2), Cl.none()],
        wallet2
      );
      expect(result2.result).toBeOk(Cl.uint(2));

      // Mint third asset
      const result3 = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(3), Cl.none()],
        wallet3
      );
      expect(result3.result).toBeOk(Cl.uint(3));
    });

    it("should allow same user to mint multiple assets", () => {
      const result1 = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.none()],
        wallet1
      );
      expect(result1.result).toBeOk(Cl.uint(1));

      const result2 = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.none()],
        wallet1
      );
      expect(result2.result).toBeOk(Cl.uint(2));
    });

    it("should store asset data correctly with vault-id reference", () => {
      const vaultId = 5;
      const metadataUri = "https://datavault.example/asset/metadata.json";

      // Mint asset
      simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(vaultId), Cl.some(Cl.stringUtf8(metadataUri))],
        wallet1
      );

      // Get asset data
      const assetData = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-asset-data",
        [Cl.uint(1)],
        wallet1
      );

      expect(assetData.result).toBeOk(
        Cl.some(
          Cl.tuple({
            owner: Cl.principal(wallet1),
            "vault-id": Cl.uint(vaultId),
            "created-at": Cl.uint(simnet.blockHeight),
            "metadata-uri": Cl.some(Cl.stringUtf8(metadataUri)),
          })
        )
      );
    });

    it("should allow minting assets for different vault IDs", () => {
      // Mint asset for vault 1
      const result1 = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.none()],
        wallet1
      );
      expect(result1.result).toBeOk(Cl.uint(1));

      // Mint asset for vault 2
      const result2 = simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(2), Cl.none()],
        wallet1
      );
      expect(result2.result).toBeOk(Cl.uint(2));

      // Verify vault IDs are stored correctly
      const vaultId1 = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-vault-id",
        [Cl.uint(1)],
        wallet1
      );
      expect(vaultId1.result).toBeOk(Cl.some(Cl.uint(1)));

      const vaultId2 = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-vault-id",
        [Cl.uint(2)],
        wallet1
      );
      expect(vaultId2.result).toBeOk(Cl.some(Cl.uint(2)));
    });
  });

  describe("transfer function", () => {
    beforeEach(() => {
      // Mint an asset for wallet1 before each transfer test
      simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.none()],
        wallet1
      );
    });

    it("should successfully transfer asset to another user", () => {
      const result = simnet.callPublicFn(
        "data-asset-token",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet1), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));

      // Verify new owner
      const owner = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-owner",
        [Cl.uint(1)],
        wallet1
      );

      expect(owner.result).toBeOk(Cl.some(Cl.principal(wallet2)));
    });

    it("should fail when non-owner tries to transfer", () => {
      const result = simnet.callPublicFn(
        "data-asset-token",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet1), Cl.principal(wallet3)],
        wallet2 // wallet2 is not the owner
      );

      expect(result.result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when sender parameter doesn't match tx-sender", () => {
      const result = simnet.callPublicFn(
        "data-asset-token",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet2), Cl.principal(wallet3)],
        wallet1 // tx-sender is wallet1, but sender param is wallet2
      );

      expect(result.result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when transferring non-existent asset", () => {
      const result = simnet.callPublicFn(
        "data-asset-token",
        "transfer",
        [Cl.uint(999), Cl.principal(wallet1), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(201)); // ERR-ASSET-NOT-FOUND
    });

    it("should update asset-data map after transfer", () => {
      // Transfer asset
      simnet.callPublicFn(
        "data-asset-token",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet1), Cl.principal(wallet2)],
        wallet1
      );

      // Verify the owner changed
      const owner = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-owner",
        [Cl.uint(1)],
        wallet1
      );

      expect(owner.result).toBeOk(Cl.some(Cl.principal(wallet2)));
    });
  });

  describe("burn-asset function", () => {
    beforeEach(() => {
      // Mint an asset for wallet1 before each burn test
      simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.none()],
        wallet1
      );
    });

    it("should successfully burn asset by owner", () => {
      const result = simnet.callPublicFn(
        "data-asset-token",
        "burn-asset",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));

      // Verify asset no longer exists
      const owner = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-owner",
        [Cl.uint(1)],
        wallet1
      );

      expect(owner.result).toBeOk(Cl.none());
    });

    it("should fail when non-owner tries to burn asset", () => {
      const result = simnet.callPublicFn(
        "data-asset-token",
        "burn-asset",
        [Cl.uint(1)],
        wallet2 // wallet2 is not the owner
      );

      expect(result.result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when burning non-existent asset", () => {
      const result = simnet.callPublicFn(
        "data-asset-token",
        "burn-asset",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(201)); // ERR-ASSET-NOT-FOUND
    });

    it("should remove asset data after burning", () => {
      // Burn asset
      simnet.callPublicFn(
        "data-asset-token",
        "burn-asset",
        [Cl.uint(1)],
        wallet1
      );

      // Verify asset data is removed
      const assetData = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-asset-data",
        [Cl.uint(1)],
        wallet1
      );

      expect(assetData.result).toBeOk(Cl.none());
    });

    it("should allow burning after transfer", () => {
      // Transfer asset to wallet2
      simnet.callPublicFn(
        "data-asset-token",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet1), Cl.principal(wallet2)],
        wallet1
      );

      // Burn asset as new owner
      const result = simnet.callPublicFn(
        "data-asset-token",
        "burn-asset",
        [Cl.uint(1)],
        wallet2
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });
  });

  describe("update-metadata-uri function", () => {
    beforeEach(() => {
      // Mint an asset for wallet1 before each test
      simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.none()],
        wallet1
      );
    });

    it("should successfully update metadata URI by owner", () => {
      const newUri = "https://datavault.example/asset/1/updated-metadata.json";
      const result = simnet.callPublicFn(
        "data-asset-token",
        "update-metadata-uri",
        [Cl.uint(1), Cl.stringUtf8(newUri)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));

      // Verify URI was updated
      const metadataUri = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-metadata-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(metadataUri.result).toBeOk(Cl.some(Cl.stringUtf8(newUri)));
    });

    it("should fail when non-owner tries to update metadata URI", () => {
      const newUri = "https://datavault.example/asset/1/malicious.json";
      const result = simnet.callPublicFn(
        "data-asset-token",
        "update-metadata-uri",
        [Cl.uint(1), Cl.stringUtf8(newUri)],
        wallet2 // wallet2 is not the owner
      );

      expect(result.result).toBeErr(Cl.uint(200)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when updating non-existent asset", () => {
      const newUri = "https://datavault.example/asset/999/metadata.json";
      const result = simnet.callPublicFn(
        "data-asset-token",
        "update-metadata-uri",
        [Cl.uint(999), Cl.stringUtf8(newUri)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(201)); // ERR-ASSET-NOT-FOUND
    });

    it("should allow updating URI multiple times", () => {
      const uri1 = "https://datavault.example/asset/1/metadata-v1.json";
      const uri2 = "https://datavault.example/asset/1/metadata-v2.json";

      // First update
      simnet.callPublicFn(
        "data-asset-token",
        "update-metadata-uri",
        [Cl.uint(1), Cl.stringUtf8(uri1)],
        wallet1
      );

      // Second update
      const result = simnet.callPublicFn(
        "data-asset-token",
        "update-metadata-uri",
        [Cl.uint(1), Cl.stringUtf8(uri2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));

      // Verify latest URI
      const metadataUri = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-metadata-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(metadataUri.result).toBeOk(Cl.some(Cl.stringUtf8(uri2)));
    });
  });

  describe("read-only functions", () => {
    it("get-last-token-id should return 0 initially", () => {
      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-last-token-id",
        [],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(0));
    });

    it("get-last-token-id should return correct count after minting", () => {
      // Mint 3 assets
      simnet.callPublicFn("data-asset-token", "mint-asset", [Cl.uint(1), Cl.none()], wallet1);
      simnet.callPublicFn("data-asset-token", "mint-asset", [Cl.uint(2), Cl.none()], wallet2);
      simnet.callPublicFn("data-asset-token", "mint-asset", [Cl.uint(3), Cl.none()], wallet3);

      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-last-token-id",
        [],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(3));
    });

    it("get-owner should return correct owner", () => {
      simnet.callPublicFn("data-asset-token", "mint-asset", [Cl.uint(1), Cl.none()], wallet1);

      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-owner",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.principal(wallet1)));
    });

    it("get-owner should return none for non-existent asset", () => {
      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-owner",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-token-uri should return metadata URI", () => {
      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-token-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(
        Cl.some(Cl.stringUtf8("https://datavault.example/asset-metadata/{id}"))
      );
    });

    it("get-asset-data should return none for non-existent asset", () => {
      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-asset-data",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-vault-id should return correct vault ID", () => {
      const vaultId = 42;
      simnet.callPublicFn("data-asset-token", "mint-asset", [Cl.uint(vaultId), Cl.none()], wallet1);

      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-vault-id",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.uint(vaultId)));
    });

    it("get-vault-id should return none for non-existent asset", () => {
      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-vault-id",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-metadata-uri should return none for asset without URI", () => {
      simnet.callPublicFn("data-asset-token", "mint-asset", [Cl.uint(1), Cl.none()], wallet1);

      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-metadata-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-metadata-uri should return URI for asset with URI", () => {
      const metadataUri = "https://datavault.example/asset/1/metadata.json";
      simnet.callPublicFn(
        "data-asset-token",
        "mint-asset",
        [Cl.uint(1), Cl.some(Cl.stringUtf8(metadataUri))],
        wallet1
      );

      const result = simnet.callReadOnlyFn(
        "data-asset-token",
        "get-metadata-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.stringUtf8(metadataUri)));
    });
  });
});

