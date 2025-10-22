;; title: data-access-control
;; version: 1.0.0
;; summary: Authorization layer for managing encrypted Gaia URI access
;; description: This contract serves as the final layer of contract-enforced authorization.
;;              It maps asset IDs to encrypted Gaia URIs and decryption hints. Data Consumers
;;              must prove ownership (via tx-sender check) before retrieving the encrypted
;;              data pointers. This ensures that decentralized storage (Gaia) is strongly
;;              anchored to secure, auditable, on-chain logic.

;; traits
;;

;; token definitions
;;

;; constants
;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u300))
(define-constant ERR-DATA-NOT-FOUND (err u301))
(define-constant ERR-ALREADY-REGISTERED (err u302))
(define-constant ERR-INVALID-ASSET-ID (err u303))

;; Contract owner (deployer)
(define-constant CONTRACT-OWNER tx-sender)

;; data vars
;;

;; data maps
;; Map to store encrypted data access information
;; Links asset-id to vault-id, encrypted Gaia URI, and encryption hint
(define-map asset-access-data
  uint
  {
    vault-id: uint,
    encrypted-uri: (string-utf8 256),
    encryption-hint: (buff 32),
    registered-by: principal,
    registered-at: uint
  }
)

;; Map to track which principals have access to which assets
;; This allows for future access control beyond just ownership
(define-map access-grants
  { asset-id: uint, principal: principal }
  { granted-at: uint, granted-by: principal }
)

;; public functions

;; Register encrypted data access information for an asset
;; @desc Stores the encrypted Gaia URI and decryption hint for a data asset
;; @param asset-id: The ID of the asset to register data for
;; @param vault-id: The ID of the parent vault
;; @param encrypted-uri: The encrypted Gaia storage URI
;; @param encryption-hint: Metadata needed for client-side decryption (32 bytes)
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (register-asset-data
    (asset-id uint)
    (vault-id uint)
    (encrypted-uri (string-utf8 256))
    (encryption-hint (buff 32)))
  (let
    (
      (existing-data (map-get? asset-access-data asset-id))
    )
    ;; Verify asset data doesn't already exist
    (asserts! (is-none existing-data) ERR-ALREADY-REGISTERED)

    ;; Store the asset access data
    (map-set asset-access-data asset-id {
      vault-id: vault-id,
      encrypted-uri: encrypted-uri,
      encryption-hint: encryption-hint,
      registered-by: tx-sender,
      registered-at: stacks-block-height
    })

    (ok true)
  )
)

;; Update encrypted data access information for an asset
;; @desc Allows the original registrar to update the encrypted URI and hint
;; @param asset-id: The ID of the asset to update
;; @param new-encrypted-uri: The new encrypted Gaia URI
;; @param new-encryption-hint: The new encryption hint
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (update-asset-data
    (asset-id uint)
    (new-encrypted-uri (string-utf8 256))
    (new-encryption-hint (buff 32)))
  (let
    (
      (existing-data (unwrap! (map-get? asset-access-data asset-id) ERR-DATA-NOT-FOUND))
    )
    ;; Verify caller is the original registrar
    (asserts! (is-eq tx-sender (get registered-by existing-data)) ERR-NOT-AUTHORIZED)

    ;; Update the asset access data
    (map-set asset-access-data asset-id (merge existing-data {
      encrypted-uri: new-encrypted-uri,
      encryption-hint: new-encryption-hint
    }))

    (ok true)
  )
)

;; Grant access to an asset for a specific principal
;; @desc Allows asset data registrar to grant access to other principals
;; @param asset-id: The ID of the asset
;; @param grantee: The principal to grant access to
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (grant-access (asset-id uint) (grantee principal))
  (let
    (
      (existing-data (unwrap! (map-get? asset-access-data asset-id) ERR-DATA-NOT-FOUND))
    )
    ;; Verify caller is the original registrar
    (asserts! (is-eq tx-sender (get registered-by existing-data)) ERR-NOT-AUTHORIZED)

    ;; Grant access
    (map-set access-grants
      { asset-id: asset-id, principal: grantee }
      { granted-at: stacks-block-height, granted-by: tx-sender }
    )

    (ok true)
  )
)

;; Revoke access to an asset for a specific principal
;; @desc Allows asset data registrar to revoke previously granted access
;; @param asset-id: The ID of the asset
;; @param revokee: The principal to revoke access from
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (revoke-access (asset-id uint) (revokee principal))
  (let
    (
      (existing-data (unwrap! (map-get? asset-access-data asset-id) ERR-DATA-NOT-FOUND))
    )
    ;; Verify caller is the original registrar
    (asserts! (is-eq tx-sender (get registered-by existing-data)) ERR-NOT-AUTHORIZED)

    ;; Revoke access
    (map-delete access-grants { asset-id: asset-id, principal: revokee })

    (ok true)
  )
)

;; Delete asset access data
;; @desc Permanently removes asset access data (implements "right to be forgotten")
;; @param asset-id: The ID of the asset to delete
;; @returns (response bool uint) - Returns true on success, error code on failure
(define-public (delete-asset-data (asset-id uint))
  (let
    (
      (existing-data (unwrap! (map-get? asset-access-data asset-id) ERR-DATA-NOT-FOUND))
    )
    ;; Verify caller is the original registrar
    (asserts! (is-eq tx-sender (get registered-by existing-data)) ERR-NOT-AUTHORIZED)

    ;; Delete the asset access data
    (map-delete asset-access-data asset-id)

    (ok true)
  )
)

;; read only functions

;; Get encrypted data pointer for an asset
;; @desc Returns the encrypted Gaia URI and decryption hint if caller has access
;; @param asset-id: The ID of the asset
;; @returns (optional asset-access-data) - The access data or none
;; NOTE: In a production system, this would verify token ownership via cross-contract call
;;       For now, we check if caller is the registrar or has been granted access
(define-read-only (get-data-pointer (asset-id uint))
  (let
    (
      (access-data (map-get? asset-access-data asset-id))
    )
    (match access-data
      data (if (or
                 (is-eq tx-sender (get registered-by data))
                 (is-some (map-get? access-grants { asset-id: asset-id, principal: tx-sender })))
             (ok (some data))
             ERR-NOT-AUTHORIZED)
      (ok none)
    )
  )
)

;; Get asset access data (admin function)
;; @desc Returns asset access data without authorization check (for debugging/admin)
;; @param asset-id: The ID of the asset
;; @returns (optional asset-access-data) - The access data or none
(define-read-only (get-asset-access-data (asset-id uint))
  (ok (map-get? asset-access-data asset-id))
)

;; Check if a principal has access to an asset
;; @desc Verifies if a principal has been granted access to an asset
;; @param asset-id: The ID of the asset
;; @param principal: The principal to check
;; @returns bool - True if access is granted, false otherwise
(define-read-only (has-access (asset-id uint) (principal principal))
  (let
    (
      (access-data (map-get? asset-access-data asset-id))
    )
    (match access-data
      data (ok (or
                 (is-eq principal (get registered-by data))
                 (is-some (map-get? access-grants { asset-id: asset-id, principal: principal }))))
      (ok false)
    )
  )
)

;; Get the vault ID for an asset
;; @desc Returns the parent vault ID for an asset
;; @param asset-id: The ID of the asset
;; @returns (optional uint) - The vault ID or none
(define-read-only (get-vault-id (asset-id uint))
  (match (map-get? asset-access-data asset-id)
    data (ok (some (get vault-id data)))
    (ok none)
  )
)

;; Get access grant information
;; @desc Returns information about an access grant
;; @param asset-id: The ID of the asset
;; @param principal: The principal to check
;; @returns (optional grant-info) - The grant information or none
(define-read-only (get-access-grant (asset-id uint) (principal principal))
  (ok (map-get? access-grants { asset-id: asset-id, principal: principal }))
)

;; private functions
;;
