import { describe, expect, it, beforeEach } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;

describe("data-vault-registry contract", () => {
  describe("mint-vault function", () => {
    it("should successfully mint a new vault without Gaia URI", () => {
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.none()],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(1));
    });

    it("should successfully mint a new vault with Gaia URI", () => {
      const gaiaUri = "https://gaia.blockstack.org/hub/1234/vault-data.json";
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.some(Cl.stringUtf8(gaiaUri))],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(1));
    });

    it("should increment vault IDs for multiple mints", () => {
      // Mint first vault
      const result1 = simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.none()],
        wallet1
      );
      expect(result1.result).toBeOk(Cl.uint(1));

      // Mint second vault
      const result2 = simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.none()],
        wallet2
      );
      expect(result2.result).toBeOk(Cl.uint(2));

      // Mint third vault
      const result3 = simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.none()],
        wallet3
      );
      expect(result3.result).toBeOk(Cl.uint(3));
    });

    it("should allow same user to mint multiple vaults", () => {
      const result1 = simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.none()],
        wallet1
      );
      expect(result1.result).toBeOk(Cl.uint(1));

      const result2 = simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.none()],
        wallet1
      );
      expect(result2.result).toBeOk(Cl.uint(2));
    });

    it("should store vault data correctly", () => {
      const gaiaUri = "https://gaia.blockstack.org/hub/1234/vault-data.json";

      // Mint vault
      simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.some(Cl.stringUtf8(gaiaUri))],
        wallet1
      );

      // Get vault data
      const vaultData = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-vault-data",
        [Cl.uint(1)],
        wallet1
      );

      expect(vaultData.result).toBeOk(
        Cl.some(
          Cl.tuple({
            owner: Cl.principal(wallet1),
            "created-at": Cl.uint(simnet.blockHeight),
            "gaia-uri": Cl.some(Cl.stringUtf8(gaiaUri)),
          })
        )
      );
    });
  });

  describe("transfer function", () => {
    beforeEach(() => {
      // Mint a vault for wallet1 before each transfer test
      simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.none()],
        wallet1
      );
    });

    it("should successfully transfer vault to another user", () => {
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet1), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));

      // Verify new owner
      const owner = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-owner",
        [Cl.uint(1)],
        wallet1
      );

      expect(owner.result).toBeOk(Cl.some(Cl.principal(wallet2)));
    });

    it("should fail when non-owner tries to transfer", () => {
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet1), Cl.principal(wallet3)],
        wallet2 // wallet2 is not the owner
      );

      expect(result.result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when sender parameter doesn't match tx-sender", () => {
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet2), Cl.principal(wallet3)],
        wallet1 // tx-sender is wallet1, but sender param is wallet2
      );

      expect(result.result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when transferring non-existent vault", () => {
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "transfer",
        [Cl.uint(999), Cl.principal(wallet1), Cl.principal(wallet2)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(101)); // ERR-VAULT-NOT-FOUND
    });

    it("should update vault-data map after transfer", () => {
      // Transfer vault
      simnet.callPublicFn(
        "data-vault-registry",
        "transfer",
        [Cl.uint(1), Cl.principal(wallet1), Cl.principal(wallet2)],
        wallet1
      );

      // Verify the owner changed via get-owner function
      const owner = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-owner",
        [Cl.uint(1)],
        wallet1
      );

      expect(owner.result).toBeOk(Cl.some(Cl.principal(wallet2)));
    });
  });

  describe("update-gaia-uri function", () => {
    beforeEach(() => {
      // Mint a vault for wallet1 before each test
      simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.none()],
        wallet1
      );
    });

    it("should successfully update Gaia URI by owner", () => {
      const newUri = "https://gaia.blockstack.org/hub/5678/updated-vault.json";
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "update-gaia-uri",
        [Cl.uint(1), Cl.stringUtf8(newUri)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));

      // Verify URI was updated
      const gaiaUri = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-gaia-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(gaiaUri.result).toBeOk(Cl.some(Cl.stringUtf8(newUri)));
    });

    it("should fail when non-owner tries to update Gaia URI", () => {
      const newUri = "https://gaia.blockstack.org/hub/5678/malicious.json";
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "update-gaia-uri",
        [Cl.uint(1), Cl.stringUtf8(newUri)],
        wallet2 // wallet2 is not the owner
      );

      expect(result.result).toBeErr(Cl.uint(100)); // ERR-NOT-AUTHORIZED
    });

    it("should fail when updating non-existent vault", () => {
      const newUri = "https://gaia.blockstack.org/hub/5678/vault.json";
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "update-gaia-uri",
        [Cl.uint(999), Cl.stringUtf8(newUri)],
        wallet1
      );

      expect(result.result).toBeErr(Cl.uint(101)); // ERR-VAULT-NOT-FOUND
    });

    it("should allow updating URI multiple times", () => {
      const uri1 = "https://gaia.blockstack.org/hub/1/vault-v1.json";
      const uri2 = "https://gaia.blockstack.org/hub/1/vault-v2.json";

      // First update
      simnet.callPublicFn(
        "data-vault-registry",
        "update-gaia-uri",
        [Cl.uint(1), Cl.stringUtf8(uri1)],
        wallet1
      );

      // Second update
      const result = simnet.callPublicFn(
        "data-vault-registry",
        "update-gaia-uri",
        [Cl.uint(1), Cl.stringUtf8(uri2)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.bool(true));

      // Verify latest URI
      const gaiaUri = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-gaia-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(gaiaUri.result).toBeOk(Cl.some(Cl.stringUtf8(uri2)));
    });
  });

  describe("read-only functions", () => {
    it("get-last-token-id should return 0 initially", () => {
      const result = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-last-token-id",
        [],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(0));
    });

    it("get-last-token-id should return correct count after minting", () => {
      // Mint 3 vaults
      simnet.callPublicFn("data-vault-registry", "mint-vault", [Cl.none()], wallet1);
      simnet.callPublicFn("data-vault-registry", "mint-vault", [Cl.none()], wallet2);
      simnet.callPublicFn("data-vault-registry", "mint-vault", [Cl.none()], wallet3);

      const result = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-last-token-id",
        [],
        wallet1
      );

      expect(result.result).toBeOk(Cl.uint(3));
    });

    it("get-owner should return correct owner", () => {
      simnet.callPublicFn("data-vault-registry", "mint-vault", [Cl.none()], wallet1);

      const result = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-owner",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.principal(wallet1)));
    });

    it("get-owner should return none for non-existent vault", () => {
      const result = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-owner",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-token-uri should return metadata URI", () => {
      const result = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-token-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(
        Cl.some(Cl.stringUtf8("https://datavault.example/metadata/{id}"))
      );
    });

    it("get-vault-data should return none for non-existent vault", () => {
      const result = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-vault-data",
        [Cl.uint(999)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-gaia-uri should return none for vault without URI", () => {
      simnet.callPublicFn("data-vault-registry", "mint-vault", [Cl.none()], wallet1);

      const result = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-gaia-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.none());
    });

    it("get-gaia-uri should return URI for vault with URI", () => {
      const gaiaUri = "https://gaia.blockstack.org/hub/1234/vault.json";
      simnet.callPublicFn(
        "data-vault-registry",
        "mint-vault",
        [Cl.some(Cl.stringUtf8(gaiaUri))],
        wallet1
      );

      const result = simnet.callReadOnlyFn(
        "data-vault-registry",
        "get-gaia-uri",
        [Cl.uint(1)],
        wallet1
      );

      expect(result.result).toBeOk(Cl.some(Cl.stringUtf8(gaiaUri)));
    });
  });
});
