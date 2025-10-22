import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

describe("data-access-control contract", () => {
  const assetId = 1;
  const vaultId = 10;
  const encryptedUri = "ipfs://Qm...encrypted";
  const encryptionHint = new Uint8Array(32).fill(1); // 32 bytes of 0x01

  describe("register-asset-data function", () => {
    it("should successfully register asset data", () => {
      const result = simnet.callPublicFn(
        "data-access-control",
        "register-asset-data",
        [Cl.uint(assetId), Cl.uint(vaultId), Cl.stringUtf8(encryptedUri), Cl.buffer(encryptionHint)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("should fail when registering duplicate asset data", () => {
      // First registration
      simnet.callPublicFn(
        "data-access-control",
        "register-asset-data",
        [Cl.uint(assetId), Cl.uint(vaultId), Cl.stringUtf8(encryptedUri), Cl.buffer(encryptionHint)],
        wallet1
      );

      // Second registration should fail
      const result = simnet.callPublicFn(
        "data-access-control",
        "register-asset-data",
        [Cl.uint(assetId), Cl.uint(vaultId), Cl.stringUtf8(encryptedUri), Cl.buffer(encryptionHint)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(302)); // ERR-ALREADY-REGISTERED
    });

    it("should store asset data correctly", () => {
      simnet.callPublicFn(
        "data-access-control",
        "register-asset-data",
        [Cl.uint(assetId), Cl.uint(vaultId), Cl.stringUtf8(encryptedUri), Cl.buffer(encryptionHint)],
        wallet1
      );

      const assetData = simnet.callReadOnlyFn(
        "data-access-control",
        "get-asset-access-data",
        [Cl.uint(assetId)],
        wallet1
      );

      expect(assetData.result).toBeOk(
        Cl.some(
          Cl.tuple({
            "vault-id": Cl.uint(vaultId),
            "encrypted-uri": Cl.stringUtf8(encryptedUri),
            "encryption-hint": Cl.buffer(encryptionHint),
            "registered-by": Cl.principal(wallet1),
            "registered-at": Cl.uint(simnet.blockHeight),
          })
        )
      );
    });
  });

  describe("update-asset-data function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "data-access-control",
        "register-asset-data",
        [Cl.uint(assetId), Cl.uint(vaultId), Cl.stringUtf8(encryptedUri), Cl.buffer(encryptionHint)],
        wallet1
      );
    });

    it("should successfully update asset data by registrar", () => {
      const newUri = "ipfs://Qm...updated";
      const newHint = new Uint8Array(32).fill(2);

      const result = simnet.callPublicFn(
        "data-access-control",
        "update-asset-data",
        [Cl.uint(assetId), Cl.stringUtf8(newUri), Cl.buffer(newHint)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("should fail when non-registrar tries to update", () => {
      const newUri = "ipfs://Qm...malicious";
      const newHint = new Uint8Array(32).fill(3);

      const result = simnet.callPublicFn(
        "data-access-control",
        "update-asset-data",
        [Cl.uint(assetId), Cl.stringUtf8(newUri), Cl.buffer(newHint)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(300)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when updating non-existent asset", () => {
      const newUri = "ipfs://Qm...new";
      const newHint = new Uint8Array(32).fill(4);

      const result = simnet.callPublicFn(
        "data-access-control",
        "update-asset-data",
        [Cl.uint(999), Cl.stringUtf8(newUri), Cl.buffer(newHint)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(301)); // ERR-DATA-NOT-FOUND
    });
  });

  describe("grant-access and revoke-access functions", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "data-access-control",
        "register-asset-data",
        [Cl.uint(assetId), Cl.uint(vaultId), Cl.stringUtf8(encryptedUri), Cl.buffer(encryptionHint)],
        wallet1
      );
    });

    it("should successfully grant access to another principal", () => {
      const result = simnet.callPublicFn(
        "data-access-control",
        "grant-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("should fail when non-registrar tries to grant access", () => {
      const result = simnet.callPublicFn(
        "data-access-control",
        "grant-access",
        [Cl.uint(assetId), Cl.principal(wallet3)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(300)); // ERR-NOT-AUTHORIZED
    });

    it("should successfully revoke access", () => {
      // First grant access
      simnet.callPublicFn(
        "data-access-control",
        "grant-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      // Then revoke it
      const result = simnet.callPublicFn(
        "data-access-control",
        "revoke-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("should fail when non-registrar tries to revoke access", () => {
      const result = simnet.callPublicFn(
        "data-access-control",
        "revoke-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(300)); // ERR-NOT-AUTHORIZED
    });
  });

  describe("delete-asset-data function", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "data-access-control",
        "register-asset-data",
        [Cl.uint(assetId), Cl.uint(vaultId), Cl.stringUtf8(encryptedUri), Cl.buffer(encryptionHint)],
        wallet1
      );
    });

    it("should successfully delete asset data by registrar", () => {
      const result = simnet.callPublicFn(
        "data-access-control",
        "delete-asset-data",
        [Cl.uint(assetId)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));

      // Verify data is deleted
      const assetData = simnet.callReadOnlyFn(
        "data-access-control",
        "get-asset-access-data",
        [Cl.uint(assetId)],
        wallet1
      );

      expect(assetData.result).toBeOk(Cl.none());
    });

    it("should fail when non-registrar tries to delete", () => {
      const result = simnet.callPublicFn(
        "data-access-control",
        "delete-asset-data",
        [Cl.uint(assetId)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(300)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when deleting non-existent asset", () => {
      const result = simnet.callPublicFn(
        "data-access-control",
        "delete-asset-data",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(301)); // ERR-DATA-NOT-FOUND
    });
  });

  describe("read-only functions", () => {
    beforeEach(() => {
      simnet.callPublicFn(
        "data-access-control",
        "register-asset-data",
        [Cl.uint(assetId), Cl.uint(vaultId), Cl.stringUtf8(encryptedUri), Cl.buffer(encryptionHint)],
        wallet1
      );
    });

    it("get-data-pointer should return data for registrar", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-data-pointer",
        [Cl.uint(assetId)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.tuple({
        "vault-id": Cl.uint(vaultId),
        "encrypted-uri": Cl.stringUtf8(encryptedUri),
        "encryption-hint": Cl.buffer(encryptionHint),
        "registered-by": Cl.principal(wallet1),
        "registered-at": Cl.uint(simnet.blockHeight),
      })));
    });

    it("get-data-pointer should fail for unauthorized principal", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-data-pointer",
        [Cl.uint(assetId)],
        wallet2
      );

      expect(result.result).toBeErr(Cl.uint(300)); // ERR-NOT-AUTHORIZED
    });

    it("get-data-pointer should return data for granted principal", () => {
      // Grant access to wallet2
      simnet.callPublicFn(
        "data-access-control",
        "grant-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-data-pointer",
        [Cl.uint(assetId)],
        wallet2
      );

      // Verify the result is ok - we can't check exact block height as it varies
      const resultStr = Cl.prettyPrint(result.result);
      expect(resultStr).toContain("(ok (some");
      expect(resultStr).toContain("vault-id: u10");
      expect(resultStr).toContain("encrypted-uri: u\"ipfs://Qm...encrypted\"");
    });

    it("has-access should return true for registrar", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "has-access",
        [Cl.uint(assetId), Cl.principal(wallet1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("has-access should return false for unauthorized principal", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "has-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(false));
    });

    it("has-access should return true for granted principal", () => {
      // Grant access to wallet2
      simnet.callPublicFn(
        "data-access-control",
        "grant-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "has-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));
    });

    it("get-vault-id should return correct vault ID", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-vault-id",
        [Cl.uint(assetId)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.uint(vaultId)));
    });

    it("get-vault-id should return none for non-existent asset", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-vault-id",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-access-grant should return grant info", () => {
      // Grant access to wallet2
      simnet.callPublicFn(
        "data-access-control",
        "grant-access",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-access-grant",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(
        Cl.some(
          Cl.tuple({
            "granted-at": Cl.uint(simnet.blockHeight),
            "granted-by": Cl.principal(wallet1),
          })
        )
      );
    });

    it("get-access-grant should return none for non-granted principal", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-access-grant",
        [Cl.uint(assetId), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-asset-access-data should return asset data", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-asset-access-data",
        [Cl.uint(assetId)],
        wallet1
      );

      expect(result.result).toBeOk(
        Cl.some(
          Cl.tuple({
            "vault-id": Cl.uint(vaultId),
            "encrypted-uri": Cl.stringUtf8(encryptedUri),
            "encryption-hint": Cl.buffer(encryptionHint),
            "registered-by": Cl.principal(wallet1),
            "registered-at": Cl.uint(simnet.blockHeight),
          })
        )
      );
    });

    it("get-asset-access-data should return none for non-existent asset", () => {
      const result = simnet.callReadOnlyFn(
        "data-access-control",
        "get-asset-access-data",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });
  });
});


