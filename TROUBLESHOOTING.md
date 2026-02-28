# Notixa Troubleshooting Guide

## Telegram Connection Issues

### Problem: ETIMEDOUT Errors
If you're seeing errors like:
```
Telegram polling error: EFATAL: AggregateError
Error details: RequestError: AggregateError
    at new RequestError (/path/to/node_modules/request-promise-core/lib/errors.js:14:15)
    ...
    at Timeout.internalConnectMultipleTimeout (node:net:1742:5)
```

### Root Cause
The network test (`node src/networkTest.js`) shows that Telegram's API endpoints are being blocked or filtered in your network. This is common in countries or networks where Telegram is restricted.

### Solutions

#### 1. Use a Proxy (Recommended)

**For Telegram Bot API (HTTP Proxy):**
```bash
# Add to your .env file:
HTTP_PROXY=true
HTTP_PROXY_HOST=your_proxy_host
HTTP_PROXY_PORT=your_proxy_port
HTTP_PROXY_AUTH=username:password  # Optional
```

**For MTProto Connections (SOCKS Proxy):**
```bash
# Add to your .env file:
SOCKS_PROXY=true
SOCKS_PROXY_HOST=your_socks_proxy_host
SOCKS_PROXY_PORT=your_socks_proxy_port
SOCKS_PROXY_USERNAME=username  # Optional
SOCKS_PROXY_PASSWORD=password  # Optional
```

#### 2. Use Alternative Telegram API URL
```bash
# Add to your .env file:
TELEGRAM_API_URL=https://api.telegram.org
```

#### 3. Use a VPN
Connect to a VPN server in a country where Telegram is not blocked.

#### 4. Use Cloudflare Warp or Similar Services
Install and connect to Cloudflare Warp or similar DNS/VPN services.

### Testing Your Setup

1. **Test Network Connectivity:**
   ```bash
   node src/networkTest.js
   ```

2. **Check Proxy Configuration:**
   The test will show your current proxy settings.

3. **Verify Telegram Access:**
   After setting up a proxy/VPN, run the network test again to confirm Telegram endpoints are accessible.

### Example .env Configuration with Proxy

```env
BOT_TOKEN=8784891926:AAERVrdrGyYzZCNUtUxtHqmKSf01DVHApe8
API_ID=38913485
API_HASH=c8d0b30a0d914507c7243d5d0e568894
PHONE_NUMBER=+251919334506
SESSION_STRING=your_session_string_here
PORT=3000

# HTTP Proxy for Telegram Bot API
HTTP_PROXY=true
HTTP_PROXY_HOST=127.0.0.1
HTTP_PROXY_PORT=8080
HTTP_PROXY_AUTH=myuser:mypass

# SOCKS Proxy for MTProto connections
SOCKS_PROXY=true
SOCKS_PROXY_HOST=127.0.0.1
SOCKS_PROXY_PORT=1080
SOCKS_PROXY_USERNAME=myuser
SOCKS_PROXY_PASSWORD=mypass
```

### Common Proxy Services

- **Shadowsocks:** SOCKS5 proxy, commonly used to bypass restrictions
- **V2Ray:** Advanced proxy protocol
- **Tor:** Anonymity network (slower but effective)
- **Commercial VPNs:** ExpressVPN, NordVPN, Surfshark, etc.

### Debugging Tips

1. **Check if Telegram is blocked:**
   ```bash
   curl -I https://api.telegram.org
   ```

2. **Test with different proxies:**
   Try multiple proxy servers if one doesn't work.

3. **Monitor logs:**
   The enhanced error handling will show detailed connection attempts.

4. **Use alternative DNS:**
   Try changing your DNS to 1.1.1.1 or 8.8.8.8.

### If Nothing Works

1. **Contact your ISP:** Ask if they block Telegram and if there are alternatives.

2. **Use Telegram Web:** Access Telegram through web.telegram.org which might have different blocking rules.

3. **Consider alternative platforms:** If Telegram remains inaccessible, consider using other messaging platforms that your network allows.

### Additional Resources

- [Telegram Proxy Setup Guide](https://telegram.org/blog/proxy)
- [Shadowsocks Documentation](https://shadowsocks.org/)
- [V2Ray Documentation](https://www.v2ray.com/)