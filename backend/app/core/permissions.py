ROLE_DONOR = "donor"
ROLE_RECEIVER = "receiver"
ROLE_DELIVERY = "delivery"
ROLE_ADMIN = "admin"

ALL_ROLES = (ROLE_DONOR, ROLE_RECEIVER, ROLE_DELIVERY, ROLE_ADMIN)
PUBLIC_REGISTER_ROLES = (ROLE_DONOR, ROLE_RECEIVER, ROLE_DELIVERY)

VERIFICATION_STATUSES = (
    "NOT_SUBMITTED",
    "PENDING",
    "UNDER_REVIEW",
    "ADDITIONAL_DOCUMENTS_REQUIRED",
    "VERIFIED",
    "REJECTED",
    "SUSPENDED",
    "EXPIRED",
)

ROLE_DEFAULT_PERMISSIONS: dict[str, list[str]] = {
    ROLE_DONOR: [
        "donation:create",
        "donation:update",
        "donation:cancel",
        "donation:view_own",
        "org:manage_own",
        "analytics:view_own",
    ],
    ROLE_RECEIVER: [
        "donation:discover",
        "claim:create",
        "claim:cancel",
        "inventory:manage",
        "distribution:record",
        "request:create",
        "org:manage_own",
        "analytics:view_own",
    ],
    ROLE_DELIVERY: [
        "delivery:view_available",
        "delivery:accept",
        "delivery:update_status",
        "delivery:update_location",
        "delivery:proof_upload",
        "analytics:view_own",
    ],
    ROLE_ADMIN: [
        "admin:dashboard",
        "admin:users",
        "admin:verification",
        "admin:donations",
        "admin:deliveries",
        "admin:claims",
        "admin:complaints",
        "admin:analytics",
        "admin:audit_logs",
        "admin:settings",
    ],
}
