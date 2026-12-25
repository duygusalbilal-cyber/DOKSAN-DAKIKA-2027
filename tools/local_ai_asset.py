"""Local RealVisXL asset generator. Python standard library only."""
import argparse, json, time, urllib.request, urllib.parse
from pathlib import Path
BASE = "http://127.0.0.1:8188"
def request(path, data=None):
    req = urllib.request.Request(BASE + path, data=None if data is None else json.dumps(data).encode(), headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)
def generate(prompt, output, seed):
    info = request("/object_info")
    names = info["CheckpointLoaderSimple"]["input"]["required"]["ckpt_name"][0]
    model = next((n for n in names if "realvis" in n.lower() and "v5" in n.lower()), None)
    if not model:
        raise RuntimeError("Installed RealVisXL V5 checkpoint not found; no download attempted.")
    def node(kind, **inputs): return {"class_type":kind,"inputs":inputs}
    graph = {
        "1":node("CheckpointLoaderSimple",ckpt_name=model),
        "2":node("CLIPTextEncode",clip=["1",1],text=prompt),
        "3":node("CLIPTextEncode",clip=["1",1],text="blurry, distorted, watermark, text, low quality"),
        "4":node("EmptyLatentImage",width=1344,height=768,batch_size=1),
        "5":node("KSampler",model=["1",0],positive=["2",0],negative=["3",0],latent_image=["4",0],seed=seed,steps=30,cfg=6,sampler_name="dpmpp_2m",scheduler="karras",denoise=1),
        "6":node("VAEDecode",samples=["5",0],vae=["1",2]),
        "7":node("SaveImage",images=["6",0],filename_prefix="PROJECT_AI/asset")}
    job = request("/prompt",{"prompt":graph})["prompt_id"]
    deadline = time.monotonic()+900
    while time.monotonic()<deadline:
        entry = request("/history/"+job).get(job)
        if entry:
            if entry["status"]["status_str"]!="success":
                raise RuntimeError(str(entry["status"]))
            image=entry["outputs"]["7"]["images"][0]
            query=urllib.parse.urlencode({k:image[k] for k in ("filename","subfolder","type")})
            with urllib.request.urlopen(BASE+"/view?"+query,timeout=60) as r: data=r.read()
            if not data.startswith(b"\x89PNG\r\n\x1a\n"): raise RuntimeError("Expected PNG")
            output=Path(output)
            output.parent.mkdir(parents=True,exist_ok=True)
            with output.open("xb") as f: f.write(data)
            return output
        time.sleep(3)
    raise TimeoutError("ComfyUI job did not finish within 15 minutes")
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("prompt")
    p.add_argument("output")
    p.add_argument("--seed",type=int,default=20261226)
    a=p.parse_args()
    print(generate(a.prompt,a.output,a.seed))
