"""기내방송(객실 승무원) 음성을 VoxCPM2로 만든다. voices.mjs가 이 결과를 사이트용 파일로 줄인다.
준비: 파이썬 3.10 이상, CUDA용 torch, pip install voxcpm librosa soundfile, 모델 openbmb/VoxCPM2
사용: python scripts/cabin-voice.py <모델 폴더> <결과 폴더>   (문구는 scripts/voice-lines.mjs에서 읽는다. 이미 있는 문구는 건너뛴다)
기준 목소리 cabin-ref.flac은 글로 말투를 지시해 만든 합성 음성이다(실존 인물의 녹음이 아니다). 2027-01-02에 사용자가 골랐다.
높낮이나 길이는 손대지 않는다. 문장마다 여러 번 만들어 기준 목소리와 높이, 빠르기가 가장 비슷한 것을 고른다"""
import hashlib, json, subprocess, sys
from pathlib import Path
import librosa, numpy as np, soundfile as sf, torch
from voxcpm import VoxCPM

WHO = '기내방송(객실 승무원)'
TAKES = 3
here = Path(__file__).parent
REF = here / 'cabin-ref.flac'
REF_TEXT = '손님 여러분, 안녕하십니까. 제주까지 가는 가람항공 삼백이십 편에 탑승하신 것을 환영합니다. 가지고 계신 짐은 앞 좌석 아래나 머리 위 선반에 넣어 주시고, 좌석벨트를 매 주시기 바랍니다.'
model, out = sys.argv[1], Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)


def measure(x, sr, text):
    x = librosa.effects.trim(x, top_db=40)[0]
    f, v, _ = librosa.pyin(x, fmin=90, fmax=450, sr=sr, hop_length=1024)
    f = f[v]
    if len(f) < 10:
        return None
    st = 12 * np.log2(f / np.median(f))
    return float(np.median(f)), float(np.std(st)), len([c for c in text if '가' <= c <= '힣']) / (len(x) / sr)


lines = json.loads(subprocess.run(['node', str(here / 'voice-lines.mjs')], capture_output=True, encoding='utf-8', check=True).stdout)
todo = [t for w, t in lines if w == WHO and not (out / (hashlib.sha1(t.encode()).hexdigest()[:10] + '.wav')).exists()]
r, rsr = sf.read(REF, dtype='float32')
base = measure(r, rsr, REF_TEXT)
print('기준', [round(q, 1) for q in base], flush=True)
m = VoxCPM.from_pretrained(model, load_denoiser=False, optimize=False)
sr = m.tts_model.sample_rate
for t in todo:
    best = None
    for n in range(TAKES):
        torch.manual_seed(100 + n)
        x = np.asarray(m.generate(text=t, prompt_wav_path=str(REF), prompt_text=REF_TEXT, reference_wav_path=str(REF), cfg_value=2.0, inference_timesteps=20), dtype=np.float32).squeeze()
        q = measure(x, sr, t)
        if not q:
            continue
        bad = abs(12 * np.log2(q[0] / base[0])) + max(0, q[1] - base[1]) + 8 * abs(np.log(q[2] / base[2])) + (5 if abs(x).max() >= 0.999 else 0)
        if best is None or bad < best[0]:
            best = (bad, x, q)
    if best is None:
        sys.exit('만들지 못함: ' + t)
    sf.write(out / (hashlib.sha1(t.encode()).hexdigest()[:10] + '.wav'), best[1], sr)
    print(f'벌점 {best[0]:.1f} 높이 {best[2][0]:.0f}Hz 폭 {best[2][1]:.1f} 초당 {best[2][2]:.1f}자 {len(best[1]) / sr:.1f}초 {t}', flush=True)
