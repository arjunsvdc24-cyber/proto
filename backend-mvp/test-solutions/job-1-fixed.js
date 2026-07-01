// Fixed solution for Job 1
async function refreshToken(currentToken) {
  const isExpired = (token) => {
    try {
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      return payload.exp < Date.now() / 1000;
    } catch {
      return true;
    }
  };

  const generateNewToken = () => {
    const payload = { sub: 'user-123', exp: Math.floor(Date.now() / 1000) + 3600 };
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${header}.${body}.signature`;
  };

  if (isExpired(currentToken)) {
    const newToken = generateNewToken();
    if (isExpired(newToken)) {
      throw new Error('Refresh failed: new token is still expired');
    }
    return newToken;
  }

  return currentToken;
}

module.exports = { refreshToken };
