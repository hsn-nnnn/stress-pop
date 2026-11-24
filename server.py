# Python 兜底服务器（没装 Node 时用）
import http.server, socketserver

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.mjs': 'text/javascript',
        '.js': 'text/javascript',
        '.wasm': 'application/wasm',
        '.task': 'application/octet-stream',
        '.json': 'application/json',
    }

    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'credentialless')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('127.0.0.1', 5173), H) as s:
    print('\n  捏爆压力已启动：http://127.0.0.1:5173/')
    print('  摄像头画面只在本机处理，不会上传。')
    print('  关掉这个窗口就停止。\n')
    import webbrowser
    webbrowser.open('http://127.0.0.1:5173/')
    s.serve_forever()
