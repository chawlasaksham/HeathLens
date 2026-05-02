# HealthLens Test Credentials

## Admin
- Email: admin@healthlens.app
- Password: admin123
- Role: admin

## Test User (created by testing agent if needed)
- Email: testuser@healthlens.app
- Password: Test1234!
- Role: user

## Auth endpoints
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET  /api/auth/me
- PATCH /api/auth/language

## Uses JWT cookie (access_token, httponly) AND Authorization: Bearer header.
