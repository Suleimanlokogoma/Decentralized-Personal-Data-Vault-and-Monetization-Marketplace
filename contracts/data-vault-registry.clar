;; title: data-vault-registry
;; version: 1.0.0
;; summary: SIP-009 compliant NFT contract for managing personal data vault ownership
;; description: This contract manages the registration and ownership of personal data vaults
;;              on-chain. Each vault is represented as a non-fungible token (NFT) linked to
;;              a Stacks Principal. It serves as the single source of truth for vault ownership
;;              and stores references to encrypted data stored in Gaia hubs.

;; traits
;;

;; token definitions
;; Define the data-vault-nft as a non-fungible token following SIP-009 standard
(define-non-fungible-token data-vault-nft uint)

;; constants
;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-VAULT-NOT-FOUND (err u101))
(define-constant ERR-ALREADY-EXISTS (err u102))
(define-constant ERR-INVALID-VAULT-ID (err u103))

;; Contract owner (deployer)
(define-constant CONTRACT-OWNER tx-sender)

;; data vars
;; Counter for tracking the last minted vault ID
(define-data-var last-vault-id uint u0)

;; data maps
;; Map to store vault metadata
;; Links vault-id to owner principal, creation timestamp, and optional Gaia URI
(define-map vault-data
  uint
  {
    owner: principal,
    created-at: uint,
    gaia-uri: (optional (string-utf8 256))
  }
)

;; public functions

;; Mint a new data vault NFT
;; @desc Creates a new vault NFT and assigns it to the caller
;; @param gaia-uri: Optional URI pointing to the encrypted data in Gaia storage
;; @returns (response uint uint) - Returns the new vault-id on success, error code on failure
(define-public (mint-vault (gaia-uri (optional (string-utf8 256))))
  (let
    (
      (new-vault-id (+ (var-get last-vault-id) u1))
      (caller tx-sender)
    )
    ;; Mint the NFT to the caller
    (try! (nft-mint? data-vault-nft new-vault-id caller))

    ;; Store vault metadata
    (map-set vault-data new-vault-id {
      owner: caller,
      created-at: stacks-block-height,
      gaia-uri: gaia-uri
    })

    ;; Update the counter
    (var-set last-vault-id new-vault-id)

    ;; Return the new vault ID
    (ok new-vault-id)
  )
)

;; Transfer a vault NFT to a new owner
;; @desc Transfers vault ownership following SIP-009 standard
;; @param vault-id: The ID of the vault to transfer
;; @param sender: The current owner of the vault
;; @param recipient: The new owner of the vault
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (transfer (vault-id uint) (sender principal) (recipient principal))
  (begin
    ;; Verify the sender is the current owner
    (asserts! (is-eq tx-sender sender) ERR-NOT-AUTHORIZED)

    ;; Verify the vault exists
    (asserts! (is-some (nft-get-owner? data-vault-nft vault-id)) ERR-VAULT-NOT-FOUND)

    ;; Transfer the NFT
    (try! (nft-transfer? data-vault-nft vault-id sender recipient))

    ;; Update the owner in vault-data map
    (match (map-get? vault-data vault-id)
      vault-info (map-set vault-data vault-id (merge vault-info { owner: recipient }))
      false ;; This should never happen if nft-get-owner succeeded
    )

    (ok true)
  )
)

;; Update the Gaia URI for a vault
;; @desc Allows vault owner to update the Gaia storage URI
;; @param vault-id: The ID of the vault to update
;; @param new-gaia-uri: The new Gaia URI
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (update-gaia-uri (vault-id uint) (new-gaia-uri (string-utf8 256)))
  (let
    (
      (vault-owner (unwrap! (nft-get-owner? data-vault-nft vault-id) ERR-VAULT-NOT-FOUND))
    )
    ;; Verify caller is the vault owner
    (asserts! (is-eq tx-sender vault-owner) ERR-NOT-AUTHORIZED)

    ;; Update the Gaia URI in vault-data
    (match (map-get? vault-data vault-id)
      vault-info (begin
        (map-set vault-data vault-id (merge vault-info { gaia-uri: (some new-gaia-uri) }))
        (ok true)
      )
      ERR-VAULT-NOT-FOUND
    )
  )
)

;; read only functions

;; Get the last minted vault ID
;; @desc Returns the total number of vaults minted (SIP-009 requirement)
;; @returns uint - The last vault ID
(define-read-only (get-last-token-id)
  (ok (var-get last-vault-id))
)

;; Get the owner of a vault
;; @desc Returns the principal that owns the specified vault (SIP-009 requirement)
;; @param vault-id: The ID of the vault
;; @returns (optional principal) - The owner principal or none
(define-read-only (get-owner (vault-id uint))
  (ok (nft-get-owner? data-vault-nft vault-id))
)

;; Get the token URI for a vault
;; @desc Returns metadata URI for the vault (SIP-009 requirement)
;; @param vault-id: The ID of the vault
;; @returns (optional string-utf8) - The token URI or none
(define-read-only (get-token-uri (vault-id uint))
  (ok (some u"https://datavault.example/metadata/{id}"))
)

;; Get complete vault data
;; @desc Returns all metadata associated with a vault
;; @param vault-id: The ID of the vault
;; @returns (optional vault-data) - The vault metadata or none
(define-read-only (get-vault-data (vault-id uint))
  (ok (map-get? vault-data vault-id))
)

;; Get the Gaia URI for a vault
;; @desc Returns the Gaia storage URI for a vault
;; @param vault-id: The ID of the vault
;; @returns (optional string-utf8) - The Gaia URI or none
(define-read-only (get-gaia-uri (vault-id uint))
  (match (map-get? vault-data vault-id)
    vault-info (ok (get gaia-uri vault-info))
    (ok none)
  )
)

;; private functions
;;
