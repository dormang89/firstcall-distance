const COOKIE_NAME = 'fc_auth';
const MAX_AGE_SEC = 60 * 60 * 24 * 400; // 크롬 최대 허용(400일, 약 13개월) 유지

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

async function signToken(secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode('firstcall-distance-auth-v1'));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function loginHtml(errorMsg = '') {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>첫콜 직선거리 · 직원 접속</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
  body{
    font-family:'Pretendard Variable',Pretendard,-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;
    background:#F4F6F9;color:#191F28;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;
  }
  @media (prefers-color-scheme:dark){
    body{background:#121316;color:#F2F4F6;}
    .card{background:#1E2025!important;border-color:#2D3139!important;}
    input{background:#272A31!important;border-color:#363B45!important;color:#F2F4F6!important;}
    .sub{color:#9AA3B2!important;}
  }
  .card{
    width:100%;max-width:360px;background:#FFFFFF;border:1px solid #E5E8EB;border-radius:20px;
    padding:28px 22px;box-shadow:0 8px 28px rgba(0,0,0,0.06);
  }
  .badge{
    display:inline-flex;align-items:center;gap:6px;background:#E8F3FF;color:#1B64DA;
    font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;margin-bottom:14px;
  }
  h1{font-size:22px;font-weight:800;letter-spacing:-0.4px;margin-bottom:6px;}
  .sub{font-size:14px;color:#6B7684;line-height:1.45;margin-bottom:20px;}
  input{
    width:100%;height:48px;border:1.5px solid #D1D6DB;border-radius:12px;padding:0 14px;
    font-size:16px;outline:none;transition:border-color .15s;background:#FAFBFC;
  }
  input:focus{border-color:#3182F6;background:#FFFFFF;}
  button{
    width:100%;height:48px;margin-top:12px;border:0;border-radius:12px;background:#3182F6;
    color:#FFFFFF;font-size:15px;font-weight:700;cursor:pointer;
  }
  button:active{transform:scale(0.99);background:#1B64DA;}
  .err{
    margin-top:12px;font-size:13px;color:#E11D48;background:#FFF1F2;border:1px solid #FECDD3;
    padding:9px 12px;border-radius:10px;font-weight:600;
  }
  .hint{margin-top:14px;font-size:12px;color:#8B95A1;text-align:center;}
</style>
</head>
<body>
  <div class="card">
    <div class="badge">● 첫콜 5km 기준</div>
    <h1>첫콜 직선거리</h1>
    <p class="sub">직원 전용 페이지입니다.<br>접속 비밀번호를 입력해 주세요.</p>
    <form method="POST" action="/__auth">
      <input type="password" name="password" placeholder="접속 비밀번호" autocomplete="current-password" required autofocus>
      <button type="submit">들어가기</button>
    </form>
    ${errorMsg ? `<div class="err">${errorMsg}</div>` : ''}
    <div class="hint">한 번 입력하면 1년 이상 자동 유지됩니다.</div>
  </div>
</body>
</html>`;
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const expectedPassword = env.ACCESS_PASSWORD;

  if (!expectedPassword) {
    return new Response(
      loginHtml('관리자 설정(ACCESS_PASSWORD)이 아직 등록되지 않았습니다.'),
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
    );
  }

  const validToken = await signToken(expectedPassword);

  if (url.pathname === '/__auth' && request.method === 'POST') {
    const form = await request.formData();
    const input = String(form.get('password') || '');
    if (timingSafeEqual(input, expectedPassword)) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: '/',
          'Set-Cookie': `${COOKIE_NAME}=${validToken}; Path=/; Max-Age=${MAX_AGE_SEC}; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store',
        },
      });
    }
    return new Response(loginHtml('비밀번호가 맞지 않아요. 다시 확인해 주세요.'), {
      status: 401,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  if (url.pathname === '/__logout') {
    return new Response(null, {
      status: 302,
      headers: {
        Location: '/',
        'Set-Cookie': `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
      },
    });
  }

  const cookies = parseCookies(request.headers.get('Cookie'));
  if (!timingSafeEqual(cookies[COOKIE_NAME] || '', validToken)) {
    return new Response(loginHtml(), {
      status: 401,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  if (url.pathname === '/__config' && request.method === 'GET') {
    const kakaoKey = env.KAKAO_JS_KEY ? String(env.KAKAO_JS_KEY).trim() : '';
    return new Response(JSON.stringify({ kakaoKey, managed: Boolean(kakaoKey) }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  // ---- 인증된 OpenStreetMap 지도 타일 프록시: GET /__tile/{z}/{x}/{y} ----
  // fc_auth 쿠키 검사를 통과한 요청만 여기까지 내려옵니다 (미인증 시 위에서 401).
  // 같은 오리진으로 타일을 받아야 Canvas가 CORS 오염 없이 PNG/JPG로 저장됩니다.
  const tileMatch = url.pathname.match(/^\/__tile\/(\d{1,2})\/(\d{1,7})\/(\d{1,7})(?:\.png)?$/);
  if (tileMatch) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
      });
    }
    const z = Number(tileMatch[1]);
    const x = Number(tileMatch[2]);
    const y = Number(tileMatch[3]);
    const maxIndex = (z >= 0 && z <= 20) ? Math.pow(2, z) : 0;
    const valid = Number.isInteger(z) && z >= 6 && z <= 18 &&
      Number.isInteger(x) && Number.isInteger(y) &&
      x >= 0 && y >= 0 && x < maxIndex && y < maxIndex;
    const tileHeaders = { 'X-Robots-Tag': 'noindex, nofollow' };
    if (!valid) {
      return new Response('invalid tile coordinates', {
        status: 400,
        headers: { ...tileHeaders, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    let upstream;
    try {
      upstream = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, {
        method: 'GET',
        headers: {
          'User-Agent': 'firstcall-distance/1.0 (https://firstcall-distance.pages.dev)',
          'Accept': 'image/png,image/*;q=0.8,*/*;q=0.5',
        },
        cf: { cacheEverything: true, cacheTtl: 86400 },
      });
    } catch (e) {
      return new Response('tile upstream error', {
        status: 502,
        headers: { ...tileHeaders, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    const upstreamType = upstream.headers.get('Content-Type') || '';
    if (!upstream.ok || upstreamType.indexOf('image/png') === -1) {
      return new Response('tile upstream failed', {
        status: upstream.status === 404 ? 404 : 502,
        headers: { ...tileHeaders, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    const tileBody = await upstream.arrayBuffer();
    return new Response(request.method === 'HEAD' ? null : tileBody, {
      status: 200,
      headers: {
        ...tileHeaders,
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }

  const response = await next();
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
