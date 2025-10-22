;; title: data-marketplace
;; version: 1.0.0
;; summary: Marketplace for data asset listings and trading
;; description: This contract enables Data Owners to list their data assets for sale
;;              and Data Consumers to discover and purchase access. Listings include
;;              price, payment token, and active status. This creates a decentralized
;;              marketplace for personal data monetization.

;; traits
;;

;; token definitions
;;

;; constants
;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u400))
(define-constant ERR-LISTING-NOT-FOUND (err u401))
(define-constant ERR-LISTING-NOT-ACTIVE (err u402))
(define-constant ERR-INVALID-PRICE (err u403))
(define-constant ERR-ALREADY-LISTED (err u404))

;; Contract owner (deployer)
(define-constant CONTRACT-OWNER tx-sender)

;; data vars
;; Counter for listing IDs
(define-data-var last-listing-id uint u0)

;; data maps
;; Map to store marketplace listings
(define-map listings
  uint
  {
    seller: principal,
    asset-contract: principal,
    asset-id: uint,
    price: uint,
    payment-token: (optional principal),
    is-active: bool,
    created-at: uint,
    updated-at: uint
  }
)

;; Map to track asset-id to listing-id (one asset can only have one active listing)
(define-map asset-to-listing
  { asset-contract: principal, asset-id: uint }
  uint
)

;; Map to track purchase history
(define-map purchase-history
  { listing-id: uint, buyer: principal }
  { purchased-at: uint, price-paid: uint }
)

;; public functions

;; Create a new listing for a data asset
;; @desc Lists a data asset for sale in the marketplace
;; @param asset-contract: The contract address of the asset (data-asset-token)
;; @param asset-id: The ID of the asset to list
;; @param price: The price in micro-STX (or payment token units)
;; @param payment-token: Optional SIP-010 token contract for payment (none = STX)
;; @returns (response uint uint) - Returns the listing-id on success, error code on failure
(define-public (create-listing
    (asset-contract principal)
    (asset-id uint)
    (price uint)
    (payment-token (optional principal)))
  (let
    (
      (new-listing-id (+ (var-get last-listing-id) u1))
      (existing-listing (map-get? asset-to-listing { asset-contract: asset-contract, asset-id: asset-id }))
    )
    ;; Verify price is greater than 0
    (asserts! (> price u0) ERR-INVALID-PRICE)

    ;; Verify asset is not already listed
    (asserts! (is-none existing-listing) ERR-ALREADY-LISTED)

    ;; NOTE: In production, we would verify tx-sender owns the asset via cross-contract call
    ;; For now, we trust the caller is the asset owner

    ;; Create the listing
    (map-set listings new-listing-id {
      seller: tx-sender,
      asset-contract: asset-contract,
      asset-id: asset-id,
      price: price,
      payment-token: payment-token,
      is-active: true,
      created-at: stacks-block-height,
      updated-at: stacks-block-height
    })

    ;; Map asset to listing
    (map-set asset-to-listing
      { asset-contract: asset-contract, asset-id: asset-id }
      new-listing-id
    )

    ;; Update the counter
    (var-set last-listing-id new-listing-id)

    (ok new-listing-id)
  )
)

;; Cancel an active listing
;; @desc Removes a listing from the marketplace
;; @param listing-id: The ID of the listing to cancel
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (cancel-listing (listing-id uint))
  (let
    (
      (listing (unwrap! (map-get? listings listing-id) ERR-LISTING-NOT-FOUND))
    )
    ;; Verify caller is the seller
    (asserts! (is-eq tx-sender (get seller listing)) ERR-NOT-AUTHORIZED)

    ;; Verify listing is active
    (asserts! (get is-active listing) ERR-LISTING-NOT-ACTIVE)

    ;; Deactivate the listing
    (map-set listings listing-id (merge listing {
      is-active: false,
      updated-at: stacks-block-height
    }))

    ;; Remove asset-to-listing mapping
    (map-delete asset-to-listing {
      asset-contract: (get asset-contract listing),
      asset-id: (get asset-id listing)
    })

    (ok true)
  )
)

;; Update the price of an active listing
;; @desc Allows seller to change the price of their listing
;; @param listing-id: The ID of the listing to update
;; @param new-price: The new price
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (update-price (listing-id uint) (new-price uint))
  (let
    (
      (listing (unwrap! (map-get? listings listing-id) ERR-LISTING-NOT-FOUND))
    )
    ;; Verify caller is the seller
    (asserts! (is-eq tx-sender (get seller listing)) ERR-NOT-AUTHORIZED)

    ;; Verify listing is active
    (asserts! (get is-active listing) ERR-LISTING-NOT-ACTIVE)

    ;; Verify new price is greater than 0
    (asserts! (> new-price u0) ERR-INVALID-PRICE)

    ;; Update the price
    (map-set listings listing-id (merge listing {
      price: new-price,
      updated-at: stacks-block-height
    }))

    (ok true)
  )
)

;; Record a purchase (simplified - in production would handle payment transfer)
;; @desc Records that a buyer purchased access to a listing
;; @param listing-id: The ID of the listing being purchased
;; @returns (response bool uint) - Returns true on success, error code on failure
;; NOTE: This is a simplified version. In production, this would:
;;       1. Verify payment (STX or SIP-010 token transfer)
;;       2. Transfer asset ownership or grant access
;;       3. Handle escrow/fees if applicable
(define-public (purchase-listing (listing-id uint))
  (let
    (
      (listing (unwrap! (map-get? listings listing-id) ERR-LISTING-NOT-FOUND))
    )
    ;; Verify listing is active
    (asserts! (get is-active listing) ERR-LISTING-NOT-ACTIVE)

    ;; Record the purchase
    (map-set purchase-history
      { listing-id: listing-id, buyer: tx-sender }
      { purchased-at: stacks-block-height, price-paid: (get price listing) }
    )

    ;; NOTE: In production, we would:
    ;; 1. Transfer payment from buyer to seller
    ;; 2. Transfer asset or grant access to buyer
    ;; 3. Optionally deactivate the listing

    (ok true)
  )
)

;; read only functions

;; Get listing details
;; @desc Returns the details of a listing
;; @param listing-id: The ID of the listing
;; @returns (optional listing-data) - The listing data or none
(define-read-only (get-listing (listing-id uint))
  (ok (map-get? listings listing-id))
)

;; Get the last listing ID
;; @desc Returns the total number of listings created
;; @returns uint - The last listing ID
(define-read-only (get-last-listing-id)
  (ok (var-get last-listing-id))
)

;; Get listing ID for an asset
;; @desc Returns the listing ID for a specific asset
;; @param asset-contract: The contract address of the asset
;; @param asset-id: The ID of the asset
;; @returns (optional uint) - The listing ID or none
(define-read-only (get-listing-by-asset (asset-contract principal) (asset-id uint))
  (ok (map-get? asset-to-listing { asset-contract: asset-contract, asset-id: asset-id }))
)

;; Get purchase history
;; @desc Returns purchase information for a buyer and listing
;; @param listing-id: The ID of the listing
;; @param buyer: The principal of the buyer
;; @returns (optional purchase-data) - The purchase data or none
(define-read-only (get-purchase (listing-id uint) (buyer principal))
  (ok (map-get? purchase-history { listing-id: listing-id, buyer: buyer }))
)

;; Check if a listing is active
;; @desc Returns whether a listing is currently active
;; @param listing-id: The ID of the listing
;; @returns bool - True if active, false otherwise
(define-read-only (is-listing-active (listing-id uint))
  (match (map-get? listings listing-id)
    listing (ok (get is-active listing))
    (ok false)
  )
)

;; Get seller of a listing
;; @desc Returns the seller principal for a listing
;; @param listing-id: The ID of the listing
;; @returns (optional principal) - The seller or none
(define-read-only (get-seller (listing-id uint))
  (match (map-get? listings listing-id)
    listing (ok (some (get seller listing)))
    (ok none)
  )
)

;; private functions
;;

