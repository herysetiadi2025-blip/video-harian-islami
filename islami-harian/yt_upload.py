import os, sys, json, urllib.request, urllib.parse
def token():
    data = urllib.parse.urlencode({"client_id":os.environ["YT_CLIENT_ID"].split("&")[0],"client_secret":os.environ["YT_CLIENT_SECRET"].split("&")[0],
        "refresh_token":os.environ["YT_REFRESH_TOKEN"].split("&")[0],"grant_type":"refresh_token"}).encode()
    try:
        r = urllib.request.urlopen(urllib.request.Request("https://oauth2.googleapis.com/token", data=data))
    except urllib.error.HTTPError as e:
        print("TOKEN ERROR", e.code, e.read().decode()[:300]); sys.exit(1)
    j = json.load(r); print("token ok, scope:", j.get("scope")); return j["access_token"]
def upload(path, title, desc, privacy):
    at = token()
    meta = json.dumps({"snippet":{"title":title,"description":desc,"categoryId":"27"},
        "status":{"privacyStatus":privacy,"selfDeclaredMadeForKids":False}}).encode()
    size = os.path.getsize(path)
    req = urllib.request.Request("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
        data=meta, method="POST", headers={"Authorization":"Bearer "+at,"Content-Type":"application/json; charset=UTF-8",
        "X-Upload-Content-Type":"video/mp4","X-Upload-Content-Length":str(size)})
    try: r = urllib.request.urlopen(req)
    except urllib.error.HTTPError as e:
        print("INIT ERROR", e.code, e.read().decode()[:500]); sys.exit(1)
    loc = r.headers["Location"]
    with open(path,"rb") as f: body=f.read()
    req = urllib.request.Request(loc, data=body, method="PUT", headers={"Content-Type":"video/mp4","Content-Length":str(size)})
    try: r = urllib.request.urlopen(req, timeout=600)
    except urllib.error.HTTPError as e:
        print("UPLOAD ERROR", e.code, e.read().decode()[:500]); sys.exit(1)
    j = json.load(r); print("id", j["id"], "privacy", j["status"]["privacyStatus"], "upload", j["status"].get("uploadStatus"))
if __name__=="__main__":
    upload(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv)>3 else "", sys.argv[4] if len(sys.argv)>4 else "private")
