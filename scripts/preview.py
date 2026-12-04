from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlsplit
import json, argparse
ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'_site'
PREFIX=urlsplit(json.loads((ROOT/'course.json').read_text())['site_url']).path.rstrip('/')
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(SITE),**kwargs)
    def do_GET(self):
        if self.path=='/':
            self.send_response(302);self.send_header('Location',PREFIX+'/');self.end_headers();return
        if not self.path.startswith(PREFIX+'/'):
            self.send_error(404,'Outside the course site mount');return
        self.path=self.path[len(PREFIX):]
        super().do_GET()
parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=4321);args=parser.parse_args()
if not (SITE/'index.html').is_file():raise SystemExit('Run npm run build first')
server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
print(f'Preview: http://127.0.0.1:{args.port}{PREFIX}/',flush=True)
server.serve_forever()
