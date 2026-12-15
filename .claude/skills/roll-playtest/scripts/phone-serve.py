# 굴러라 농부를 휴대폰(다른 와이파이·LTE)에서 해 보게 하는 테스트 서버. ngrok 앞에 둔다.
#
#   python3 -I .claude/skills/roll-playtest/scripts/phone-serve.py <저장소 루트> 8138     (백그라운드로)
#   ngrok http 127.0.0.1:8138 --log stdout --log-format logfmt                           (백그라운드로)
#   주소: curl -s http://127.0.0.1:4040/api/tunnels → public_url + /roll/
#
# 하는 일 (모두 실제로 부딪힌 문제에서 나옴, 2026-12-15):
# - roll·musa·assets 만 내준다. 폴더 목록·.git·문서는 404.
# - 아이폰(Chrome/Safari)은 ngrok 안내 페이지 통과 쿠키가 /roll/ 에만 붙어서, /musa/·/assets/ 를 요청하면
#   진짜 파일 대신 안내 페이지 HTML 이 온다(소리 코드가 깨져 '게임 시작'이 안 눌리고 화면이 다 겹쳐 보임).
#   그래서 첫 화면·스크립트·css 의 ../musa/, ../assets/ 를 /roll/musa/, /roll/assets/ 로 바꿔 내준다.
# - 연결 대기 줄 256 (기본 5면 ngrok 이 한꺼번에 여는 연결이 끊겨 502), HTTP/1.1 (1.0 이면 ERR_NGROK_3004).
# - 파일 주소에 ?v=<켠 시각>, 캐시 없음: 휴대폰이 옛 사본을 쓰지 않게.
# - 첫 화면에 작은 보고 스크립트: 휴대폰에서 실패한 파일·오류를 /__log 로 받아 PHONE_LOG(기본 임시 폴더의
#   roll-phone-log.jsonl)에 적는다. 휴대폰을 직접 못 보니 이걸로 원인을 본다.
# 다 쓰면 서버와 ngrok 을 끈다(주소를 아는 누구나 들어올 수 있음).
import http.server, sys, os, re, time, json, functools, tempfile

V = str(int(time.time()))
LOG = os.environ.get('PHONE_LOG') or os.path.join(tempfile.gettempdir(), 'roll-phone-log.jsonl')
ALLOWED = ('/roll/', '/musa/', '/assets/')

PROBE = """<script>(function(){
var out={ua:navigator.userAgent,w:innerWidth,h:innerHeight,dpr:devicePixelRatio,err:[],res:[]};
addEventListener('error',function(e){var t=e.target;out.err.push(t&&t!==window?('load '+(t.src||t.href)):(e.message+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));},true);
function send(tag){try{out.tag=tag;out.t=Math.round(performance.now());out.loading=(document.querySelector('#loading,.loading')||{}).textContent;
out.res=performance.getEntriesByType('resource').filter(function(r){return r.responseStatus&&r.responseStatus!==200;}).map(function(r){return r.responseStatus+' '+r.name.split('/').pop();});
out.n=performance.getEntriesByType('resource').length;
navigator.sendBeacon('/__log',JSON.stringify(out));}catch(_){}}
addEventListener('load',function(){send('load');setTimeout(function(){send('8s');},8000);});
})();</script>"""


class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def list_directory(self, path):
        self.send_error(404)
        return None

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass

    def send_text(self, body, ctype):
        b = body.encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        n = int(self.headers.get('Content-Length') or 0)
        data = self.rfile.read(min(n, 200000)).decode('utf-8', 'replace')
        if self.path == '/__log':
            with open(LOG, 'a') as f:
                f.write(json.dumps({'at': time.strftime('%H:%M:%S'), 'd': data}, ensure_ascii=False) + '\n')
        self.send_response(204)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_HEAD(self):
        self.send_error(405)

    def do_GET(self):
        for sub in ('/roll/musa/', '/roll/assets/'):
            if self.path.startswith(sub):
                self.path = self.path[len('/roll'):]
                break
        p = self.path.split('?')[0]
        fp = self.translate_path(p)   # '..' 는 여기서 지워진다
        if not p.startswith(ALLOWED) or '/.' in p or not os.path.realpath(fp).startswith(os.path.realpath(self.directory)):
            return self.send_error(404)
        if p in ('/roll/', '/roll/index.html'):
            html = open(os.path.join(self.directory, 'roll', 'index.html'), encoding='utf-8').read()
            html = html.replace('"../musa/', '"musa/')
            html = re.sub(r'((?:src|href)=")((?!https?:|#|data:)[^"?]+\.(?:js|css))"', r'\1\2?v=' + V + '"', html)
            html = html.replace('<head>', '<head>' + PROBE, 1)
            return self.send_text(html, 'text/html; charset=utf-8')
        if p.startswith('/roll/') and p.endswith('.js') and os.path.isfile(fp):
            js = open(fp, encoding='utf-8').read().replace("'../assets/", "'assets/")
            return self.send_text(js, 'text/javascript; charset=utf-8')
        if p.endswith('.css') and os.path.isfile(fp):
            css = open(fp, encoding='utf-8').read()
            if p.startswith('/roll/'):
                css = css.replace('../assets/', 'assets/')
            css = re.sub(r'url\((["\']?)((?!data:|https?:)[^)"\']+)\1\)',
                         lambda m: 'url(' + m.group(1) + m.group(2) + '?v=' + V + m.group(1) + ')', css)
            return self.send_text(css, 'text/css; charset=utf-8')
        return super().do_GET()


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


if __name__ == '__main__':
    root, port = os.path.abspath(sys.argv[1]), int(sys.argv[2])
    print(f'phone-serve: {root} → 127.0.0.1:{port}, 보고 → {LOG}', flush=True)
    Server(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
