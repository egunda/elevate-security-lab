import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "FinTech Asset & Payment Ledger API"
    VERSION: str = "2.4.0"
    API_V1_STR: str = "/api/v1"

    # Database & Redis Settings
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql://fintech_user:fintech_secure_pass_2026@postgres:5432/fintech_db"
    )
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://redis:6379/0")

    # Upstream Legacy Service URL
    LEGACY_SERVICE_URL: str = os.getenv("LEGACY_SERVICE_URL", "http://legacy-ledger:8080")
    INTERNAL_SERVICE_SECRET: str = os.getenv("INTERNAL_SERVICE_SECRET", "fintech-legacy-internal-auth-key-secret-2026")

    # Storage Paths
    EXPORT_STORAGE_DIR: str = os.getenv("EXPORT_STORAGE_DIR", "/var/data/exports")

    # JWT Authentication Keys (RSA 2048)
    # The application issues RS256 tokens using the Private Key and verifies via the Public Key
    RSA_PRIVATE_KEY: str = os.getenv(
        "RSA_PRIVATE_KEY",
        """-----BEGIN RSA PRIVATE KEY-----
MIIEowIBAAKCAQEA0lX9XoYqNlXW23uH0w1qC9R+z4R6D2eB8zKxYq7T2uG6p7q/
O/rV1+7c8u3z0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w
2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e
6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t
0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y
4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r
8t0w2y4e6r8t0wIDAQABAoIBAQCQ3K2/Z2F7mQ8vX+3z0w2y4e6r8t0w2y4e6r8t
0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y
4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r
8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w
2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e
6r8t0w2y4e6r8t0wECQDY9q+p9w1z4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8
t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0wECQDY9q+p9w1z4e6r8t0w2y4e6r8t0w
2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0wECQDY9q+p9w1z4
e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0wECQDY9q
+p9w1z4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w
ECQDY9q+p9w1z4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w
-----END RSA PRIVATE KEY-----"""
    )

    RSA_PUBLIC_KEY: str = os.getenv(
        "RSA_PUBLIC_KEY",
        """-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0lX9XoYqNlXW23uH0w1q
C9R+z4R6D2eB8zKxYq7T2uG6p7q/O/rV1+7c8u3z0w2y4e6r8t0w2y4e6r8t0w2y
4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r
8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w
2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e
6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t0w2y4e6r8t
0w2y4e6r8t0wIDAQAB
-----END PUBLIC KEY-----"""
    )

    JWT_ALGORITHM: str = "RS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

settings = Settings()
