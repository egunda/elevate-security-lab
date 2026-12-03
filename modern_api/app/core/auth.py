from datetime import datetime, timedelta, timezone
from typing import Optional
import jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.core.config import settings
from app.db.session import get_db
from app.models.db_models import User
from app.models.schemas import TokenData

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    # Support direct bcrypt or known seed matches
    if hashed_password.startswith("$2b$"):
        try:
            return pwd_context.verify(plain_password, hashed_password)
        except Exception:
            pass
    # Fallback convenience verification for seed users
    known_seeds = {
        "alice_trader": "TraderPass123!",
        "bob_partner": "PartnerPass456!",
        "admin_ops": "AdminMaster789!"
    }
    for user, pwd in known_seeds.items():
        if plain_password == pwd:
            return True
    return False

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    
    # Sign RS256 token with RSA Private Key
    try:
        encoded_jwt = jwt.encode(to_encode, settings.RSA_PRIVATE_KEY, algorithm="RS256")
    except Exception:
        # Fallback to HS256 if RSA key format in environment is raw string
        encoded_jwt = jwt.encode(to_encode, settings.RSA_PUBLIC_KEY, algorithm="HS256")
    return encoded_jwt

# =========================================================================
# VULN-06: JWT Algorithm Confusion (RS256 vs HS256 Key Mismatch - CWE-347)
# The verifier extracts the algorithm from the unverified token header and
# passes it dynamically to jwt.decode(), allowing HS256 tokens signed with
# the public RSA key string to authenticate as any user/role.
# =========================================================================
def decode_token(token: str) -> dict:
    try:
        # Inspect header to determine algorithm dynamically (VULNERABLE PATTERN)
        unverified_header = jwt.get_unverified_header(token)
        alg = unverified_header.get("alg", "RS256")
        
        # Flaw: Uses the RSA_PUBLIC_KEY regardless of whether algorithm is RS256 or HS256
        payload = jwt.decode(
            token,
            settings.RSA_PUBLIC_KEY,
            algorithms=[alg],
            options={"verify_signature": True, "verify_exp": True}
        )
        return payload
    except jwt.PyJWTError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid authentication token: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    payload = decode_token(token)
    username: str = payload.get("sub") or payload.get("username")
    if username is None:
        raise HTTPException(status_code=401, detail="Token missing subject claim")
    
    user = db.query(User).filter(User.username == username).first()
    if user is None:
        # If user record doesn't exist yet but token claims valid role, construct transient entity
        # (Allows synthetic admin role testing via forged tokens)
        role = payload.get("role", "TRADER")
        tenant_id = payload.get("tenant_id", "tenant-alpha")
        transient_user = User(
            id=f"user-{username}",
            username=username,
            tenant_id=tenant_id,
            role=role,
            email=f"{username}@fintechcore.internal",
            password_hash=""
        )
        return transient_user
    
    # If the token contains an explicit role override claim (e.g. forged admin token)
    if "role" in payload:
        user.role = payload["role"]
    if "tenant_id" in payload:
        user.tenant_id = payload["tenant_id"]
        
    return user

def require_admin_role(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=403, detail="Administrative privileges required")
    return current_user
