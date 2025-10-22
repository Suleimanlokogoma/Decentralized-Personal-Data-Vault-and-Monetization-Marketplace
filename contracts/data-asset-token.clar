;; title: data-asset-token
;; version: 1.0.0
;; summary: SIP-009 compliant NFT contract for tokenized data access rights
;; description: This contract represents specific monetizable data assets or data license
;;              periods as non-fungible tokens. Each token grants the holder the right to
;;              access a specific data asset. Tokens can be minted, transferred, and burned.
;;              The vault-id field links each asset to its parent data vault.

;; traits
;;

;; token definitions
;; Define the data-access-nft as a non-fungible token following SIP-009 standard
(define-non-fungible-token data-access-nft uint)

;; constants
;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-ASSET-NOT-FOUND (err u201))
(define-constant ERR-ALREADY-EXISTS (err u202))
(define-constant ERR-INVALID-ASSET-ID (err u203))

;; Contract owner (deployer)
(define-constant CONTRACT-OWNER tx-sender)

;; data vars
;; Counter for tracking the last minted asset ID
(define-data-var last-asset-id uint u0)

;; data maps
;; Map to store asset metadata
;; Links asset-id to owner principal, vault-id reference, and creation timestamp
(define-map asset-data
  uint
  {
    owner: principal,
    vault-id: uint,
    created-at: uint,
    metadata-uri: (optional (string-utf8 256))
  }
)

;; public functions

;; Mint a new data access token
;; @desc Creates a new asset NFT and assigns it to the caller
;; @param vault-id: The ID of the parent vault this asset belongs to
;; @param metadata-uri: Optional URI pointing to asset metadata
;; @returns (response uint uint) - Returns the new asset-id on success, error code on failure
(define-public (mint-asset (vault-id uint) (metadata-uri (optional (string-utf8 256))))
  (let
    (
      (new-asset-id (+ (var-get last-asset-id) u1))
      (caller tx-sender)
    )
    ;; Mint the NFT to the caller
    (try! (nft-mint? data-access-nft new-asset-id caller))

    ;; Store asset metadata
    (map-set asset-data new-asset-id {
      owner: caller,
      vault-id: vault-id,
      created-at: stacks-block-height,
      metadata-uri: metadata-uri
    })

    ;; Update the counter
    (var-set last-asset-id new-asset-id)

    ;; Return the new asset ID
    (ok new-asset-id)
  )
)

;; Transfer an asset NFT to a new owner
;; @desc Transfers asset ownership following SIP-009 standard
;; @param asset-id: The ID of the asset to transfer
;; @param sender: The current owner of the asset
;; @param recipient: The new owner of the asset
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (transfer (asset-id uint) (sender principal) (recipient principal))
  (begin
    ;; Verify the sender is the current owner
    (asserts! (is-eq tx-sender sender) ERR-NOT-AUTHORIZED)

    ;; Verify the asset exists
    (asserts! (is-some (nft-get-owner? data-access-nft asset-id)) ERR-ASSET-NOT-FOUND)

    ;; Transfer the NFT
    (try! (nft-transfer? data-access-nft asset-id sender recipient))

    ;; Update the owner in asset-data map
    (match (map-get? asset-data asset-id)
      asset-info (map-set asset-data asset-id (merge asset-info { owner: recipient }))
      false ;; This should never happen if nft-get-owner succeeded
    )

    (ok true)
  )
)

;; Burn an asset token
;; @desc Permanently destroys an asset token, revoking access rights
;; @param asset-id: The ID of the asset to burn
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (burn-asset (asset-id uint))
  (let
    (
      (asset-owner (unwrap! (nft-get-owner? data-access-nft asset-id) ERR-ASSET-NOT-FOUND))
    )
    ;; Verify caller is the asset owner
    (asserts! (is-eq tx-sender asset-owner) ERR-NOT-AUTHORIZED)

    ;; Burn the NFT
    (try! (nft-burn? data-access-nft asset-id asset-owner))

    ;; Remove asset metadata
    (map-delete asset-data asset-id)

    (ok true)
  )
)

;; Update the metadata URI for an asset
;; @desc Allows asset owner to update the metadata URI
;; @param asset-id: The ID of the asset to update
;; @param new-metadata-uri: The new metadata URI
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (update-metadata-uri (asset-id uint) (new-metadata-uri (string-utf8 256)))
  (let
    (
      (asset-owner (unwrap! (nft-get-owner? data-access-nft asset-id) ERR-ASSET-NOT-FOUND))
    )
    ;; Verify caller is the asset owner
    (asserts! (is-eq tx-sender asset-owner) ERR-NOT-AUTHORIZED)

    ;; Update the metadata URI in asset-data
    (match (map-get? asset-data asset-id)
      asset-info (begin
        (map-set asset-data asset-id (merge asset-info { metadata-uri: (some new-metadata-uri) }))
        (ok true)
      )
      ERR-ASSET-NOT-FOUND
    )
  )
)

;; read only functions

;; Get the last minted asset ID
;; @desc Returns the total number of assets minted (SIP-009 requirement)
;; @returns uint - The last asset ID
(define-read-only (get-last-token-id)
  (ok (var-get last-asset-id))
)

;; Get the owner of an asset
;; @desc Returns the principal that owns the specified asset (SIP-009 requirement)
;; @param asset-id: The ID of the asset
;; @returns (optional principal) - The owner principal or none
(define-read-only (get-owner (asset-id uint))
  (ok (nft-get-owner? data-access-nft asset-id))
)

;; Get the token URI for an asset
;; @desc Returns metadata URI for the asset (SIP-009 requirement)
;; @param asset-id: The ID of the asset
;; @returns (optional string-utf8) - The token URI or none
(define-read-only (get-token-uri (asset-id uint))
  (ok (some u"https://datavault.example/asset-metadata/{id}"))
)

;; Get complete asset data
;; @desc Returns all metadata associated with an asset
;; @param asset-id: The ID of the asset
;; @returns (optional asset-data) - The asset metadata or none
(define-read-only (get-asset-data (asset-id uint))
  (ok (map-get? asset-data asset-id))
)

;; Get the vault ID for an asset
;; @desc Returns the parent vault ID for an asset
;; @param asset-id: The ID of the asset
;; @returns (optional uint) - The vault ID or none
(define-read-only (get-vault-id (asset-id uint))
  (match (map-get? asset-data asset-id)
    asset-info (ok (some (get vault-id asset-info)))
    (ok none)
  )
)

;; Get the metadata URI for an asset
;; @desc Returns the metadata URI for an asset
;; @param asset-id: The ID of the asset
;; @returns (optional string-utf8) - The metadata URI or none
(define-read-only (get-metadata-uri (asset-id uint))
  (match (map-get? asset-data asset-id)
    asset-info (ok (get metadata-uri asset-info))
    (ok none)
  )
)

;; private functions
;;
