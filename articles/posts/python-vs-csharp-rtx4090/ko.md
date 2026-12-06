# RTX 4090에서 붙어 본 Python vs 현대 C#: 89건 실측이 가른 진짜 경계선

[how-fast-is-csharp](https://devmobasa.github.io/how-fast-is-csharp/)를 넘겨 보다가 농담 반 진담 반으로 궁금해졌다. .NET 11과 NativeAOT가 CPU 자료구조에서 C, C++, Rust랑 맞붙을 정도라면, 파이토치(PyTorch)를 C#으로 다시 짜면 어떨까?

짧은 답은 "쓸데없는 짓"이다. 파이토치는 이미 텐서 계산을 C++과 CUDA로 돌린다.

진짜 궁금한 건 따로 있었다. 양쪽 다 꼼수 없이 실무 무기를 다 꺼내 들었을 때, 정확히 어디서 C#이 이기고 어디서 Python이 이기는지. 보통 언어 벤치마크는 순수 Python `for` 루프와 SIMD C#을 붙여 놓고 "100배 빠르다"고 끝내거나, `torch.matmul` 하나만 재고 "둘 다 같다"고 끝낸다. 한쪽에 기울지 않게 RunPod에서 `RTX 4090` / `AMD EPYC 75F3` 임시 Pod를 빌려(2회 합산 약 22분, 실비용 **약 $0.32**), **5개 트랙·19개 종목·총 89건**을 직접 측정했다. 비교 가능한 모든 종목의 출력 체크섬은 Python과 C#이 소수점·해시 단위로 일치했고 경고는 0건이었다.

## 양쪽 팬 모두 예상 못 한 7승 6패 6무 성적표

Python은 NumPy, Numba(`@njit`, `nogil`, `prange`), `orjson`, Triton, CuPy RawKernel, ONNX Runtime GPU(`IoBinding`), `torch.compile` + BF16 AMP를 꺼냈다. C#은 .NET 11 CoreCLR JIT와 NativeAOT(`IlcInstructionSet=native`)에서 평범한 표준 코드와 Span·SIMD 튜닝 코드(`Utf8JsonReader`, `GeneratedRegex`, `SearchValues<char>`, `TensorPrimitives`, `PriorityQueue`, `Channel<T>`), 그리고 ILGPU, `OnnxRuntime.Gpu`, TorchSharp `0.107.0`까지 다 동원했다.

19개 종목을 다 돌리고 나니 **6개는 오차 2% 이내로 사실상 비겼고**(같은 NVIDIA 라이브러리 호출), 확실히 갈린 13개 중 **C#이 7개, Python이 6개**를 가져갔다.

![RTX 4090 및 AMD EPYC 75F3 19개 종목 최종 대결표 (log2 배율)](assets/fig1_scoreboard_19_workloads_ko.png)

| 트랙 | 종목 | Python 최고 기록 | Py (ms) | C# 최고 기록 | C# (ms) | 결과 |
| :--- | :--- | :--- | :---: | :--- | :---: | :---: |
| **T1 CPU** | NDJSON 파싱·집계 (25만 줄) | `orjson` (Rust) | 269.84 | JIT `Utf8JsonReader` | 95.97 | **C# 2.81×** |
| **T1 CPU** | 정규식 로그 추출 (25만 줄) | stdlib `re` | 94.88 | JIT `GenRegex ZeroAlloc` | 17.02 | **C# 5.57×** |
| **T1 CPU** | RAG 코사인 Top-10 (20만×768, 32Q) | NumPy BLAS (14T) | 32.71 | JIT CacheBlocked SIMD | 38.06 | **Python 1.16×** |
| **T1 CPU** | 커스텀 토크나이저·어휘 집계 (475만 토큰) | `translate+split+Counter` | 780.50 | JIT `SearchValues+Span` | 247.16 | **C# 3.16×** |
| **T1 CPU** | CSR 다익스트라 (15만 노드·90만 간선) | Numba `@njit` 힙 | 48.44 | JIT Custom StructHeap | 41.58 | **C# 1.17×** |
| **T1 CPU** | 멀티코어·비동기 파이프라인 (4,096 × 8 KB) | Numba `@njit prange` | 1.31 | NativeAOT `Parallel.For` | 1.41 | **Python 1.07×** |
| **T2 GPU** | Black-Scholes (1,000만 건) | CuPy RawKernel | 0.30 | ILGPU O2+FastMath | 0.30 | **비김 (1.02×)** |
| **T2 GPU** | 4K 5×5 가우시안 Conv2D | CuPy RawKernel | 0.18 | ILGPU SharedMem Tiled | 0.33 | **Python 1.82×** |
| **T2 GPU** | GPU RAG 코사인 (20만×768, 32Q) | PyTorch cuBLAS | 0.79 | TorchSharp cuBLAS | 0.77 | **비김 (1.02×)** |
| **T3 GPU** | 초소형 GPU 연산 10,000회 (`N=1024`) | PyTorch CUDA Graph | 16.73 | ILGPU (1만 회 런치) | 25.84 | **Python 1.54×** |
| **T4 추론** | Vision CNN 순수 GPU (`B=1 × 100`) | ORT GPU IoBinding | 41.88 | ORT GPU IoBinding | 35.99 | **C# 1.16×** |
| **T4 추론** | Vision CNN 순수 GPU (`B=64 × 10`) | PyTorch `torch.compile` | 52.86 | ORT GPU IoBinding | 60.33 | **Python 1.14×** |
| **T4 추론** | 6층 Transformer 순수 GPU (`B=32 × 20`) | ORT GPU IoBinding | 49.86 | ORT GPU IoBinding | 49.48 | **비김 (1.01×)** |
| **T4 추론** | E2E 서빙, 256장 (1스레드) | NumPy + ORT GPU | 311.74 | `ArrayPool` + ORT GPU | 129.26 | **C# 2.41×** |
| **T4 추론** | E2E 서빙, 256장 (8스레드) | NumPy + ORT GPU | 128.84 | `Parallel` + ORT GPU | 40.13 | **C# 3.21×** |
| **T5 학습** | ConvNet + CPU DataLoader (엄격 FP32) | PyTorch Eager (4W) | 748.22 | TorchSharp Eager (Par) | 744.48 | **비김 (1.01×)** |
| **T5 학습** | 6층 Mini-GPT (엄격 FP32) | PyTorch Eager | 1238.69 | TorchSharp Eager | 1251.23 | **비김 (1.01×)** |
| **T5 학습** | ConvNet + DataLoader (풀파워) | PyTorch `compile`+BF16 | 566.90 | TorchSharp TF32+BF16 | 566.46 | **비김 (1.00×)** |
| **T5 학습** | 6층 Mini-GPT (풀파워) | PyTorch `compile`+SDPA+BF16 | 455.16 | TorchSharp SDPA+TF32+BF16 | 936.74 | **Python 2.06×** |

## Track 1 (CPU): 메모리 배치, 도커 cgroup 함정, 그리고 Python 동시성의 두 얼굴

편법을 막으려고 Track 1의 6개 종목은 모두 **평범하게 짠 표준 C#**과 **Span·SIMD 튜닝 C#**을 나란히 쟀다. 둘을 같이 놓고 보니 단순히 "누가 이겼다"보다 훨씬 흥미로운 패턴이 보였다.

문자열·파싱·앱 자료구조에서는 C#이 확실히 빨랐다. 다만 대충 짜면 이기지 못한다. **1A(NDJSON 25만 줄, 34.7 MB)**에서는 C# JIT `Utf8JsonReader`가 **95.97 ms**(초당 260만 줄), 평범한 `System.Text.Json` 소스 생성기도 **145.68 ms**였다. Rust 기반 Python `orjson`은 **269.84 ms**(2.81배 느림)였는데, 파싱이 빨라도 줄마다 Python `dict`를 만들고 집계 루프를 인터프리터로 돌려야 해서다. 기본 `json`은 **804.57 ms**였다. **1B(정규식)**에서는 평범한 `[GeneratedRegex]` + `rx.Matches`가 매칭 83,588건마다 힙 객체를 찍어 내느라 JIT **119.52 ms**, NativeAOT **100.47 ms**로 오히려 Python `re`(**94.88 ms**)보다 느렸다. 힙 할당이 없는 `EnumerateMatches(ReadOnlySpan<char>)`로 고치자 **17.02 ms**로 떨어지며 Python보다 **5.57배** 빨라졌다. 딱 맞는 C 함수가 없는 **1D(커스텀 토크나이저·어휘 집계, 475만 토큰, 고유 681k)**에서는 평범한 C# `Split+Dictionary`(**526.68 ms**)만으로도 Python `translate+split+Counter`(**780.50 ms**)를 앞섰고, `SearchValues<char>` + `Dictionary.GetAlternateLookup<ReadOnlySpan<char>>`를 쓰자 **247.16 ms**로 **3.16배** 벌어졌다.

이번 실험에서 가장 의외였던 반전은 **1C(CPU RAG 코사인 Top-10, 20만×768, 32쿼리)**에서 터졌다. 처음 환경변수 없이 돌렸을 때 OpenBLAS는 RunPod 컨테이너의 리눅스 cgroup v2 CPU 한도(`1360000 100000` = 14 vCPU)를 무시하고 호스트 128코어 기준으로 스레드를 띄워 **109.41 ms**까지 밀렸다. 반면 .NET은 cgroup 한도를 기본으로 읽어 14스레드로 깔끔하게 돌았다. `OPENBLAS_NUM_THREADS=14`, `OMP_NUM_THREADS=14`로 스레드 수를 맞추자 **Python NumPy BLAS가 109.41 ms에서 32.71 ms(초당 1.96억 내적)로 3.3배 빨라지며** 89줄짜리 C# L2 캐시 블로킹 SIMD(**38.06 ms**)를 단 11줄로 **1.16배** 앞섰다. 쿼리마다 586 MB 코퍼스를 새로 훑던 일반 C# `TensorPrimitives`는 **213.55 ms**(AOT) / **315.93 ms**(JIT), Numba는 **351.29 ms**(LLVM 컴파일 1.75초 별도)였다. 도커나 쿠버네티스에서 `OPENBLAS_NUM_THREADS`를 안 묶고 NumPy를 돌리면 모른 채로 성능을 3분의 1로 깎아 먹을 수 있다는 실전 교훈이다.

![Track 1 CPU: 평범한 C# 대 튜닝 C# 비교(1A–1E) 및 1F 동시성 파이프라인 지연 시간](assets/fig2_cpu_idiomatic_vs_tuned_ko.png)

그래프 탐색과 멀티코어 파이프라인에서는 Python 기본 런타임과 Numba 탈출구의 경계가 그대로 드러났다. **1E(CSR 다익스트라, 15만 노드·90만 간선)**에서 순수 Python `heapq`는 **551.36 ms**였지만, NumPy 플랫 배열로 이진 힙을 직접 짜서 Numba `@njit`에 넣으면 **48.44 ms**까지 줄어든다. C# JIT `Custom StructHeap`(**41.58 ms**)이나 표준 `PriorityQueue`(**43.97 ms** JIT / **44.80 ms** AOT)와 16% 차이까지 좁혀지는 대신 72줄의 수동 힙 구현과 **534.5 ms**의 LLVM 컴파일 시간이 든다. **1F(4,096 × 8 KB FNV-1a 청크, 14스레드)**에서는 C# NativeAOT `Parallel.For`가 **1.41 ms**(콜드 **1.8 ms**), 백프레셔 큐를 얹은 `Channel<int>` + `async/await`가 **3.76 ms**에 끝났다. 반면 Python 기본 동시성 도구는 두 자릿수~세 자릿수 차이로 뒤처졌다. 풀을 미리 띄운 `multiprocessing`이 **170.54 ms**(C# `Channel`보다 45배 느림), `asyncio.Queue`가 **1,478.87 ms**(393배 느림), 14스레드 `threading`은 GIL 경합 때문에 **2,608.27 ms**로 단일 스레드 `asyncio`보다 느렸다. 청크마다 `@njit(nogil=True)`를 `ThreadPoolExecutor`로 넘겨도 4,096번의 Python Future 디스패치에 발목이 잡혀 **179.30 ms**였다. 루프 전체를 Numba `@njit(parallel=True)` + `prange`로 넘겨야 비로소 **1.31 ms**로 C#을 따라잡는데, 이때도 평면 배열 제약과 **643.3 ms**의 LLVM 컴파일 콜드 스타트를 치러야 한다(NativeAOT는 1.8 ms).

.NET 11에서 공통으로 보인 흥미로운 점 하나: **CPU 6종목 중 5개에서 Dynamic PGO가 켜진 CoreCLR JIT가 NativeAOT보다 정상 상태 속도가 9~23% 빨랐다.** 대신 **NativeAOT는 메모리, 콜드 스타트, 그리고 `1F` 멀티코어(`Parallel.For`·`Channel+async`)에서 JIT보다 2~4배 앞섰다.**

| 종목 | Python 최고 (줄 수 / ms) | 평범한 표준 C# (줄 수 / ms) | Span·SIMD C# (줄 수 / ms) |
| :--- | :---: | :---: | :---: |
| **1A NDJSON** | `orjson`: **21줄** (269.84 ms) | STJ SourceGen: **33줄** (145.68 ms) | `Utf8JsonReader`: **51줄** (95.97 ms) |
| **1B 정규식** | stdlib `re`: **9줄** (94.88 ms) | `GeneratedRegex`: **14줄** (100.47 ms) | `EnumerateMatches`: **21줄** (17.02 ms) |
| **1C RAG Top-10** | NumPy BLAS: **11줄** (32.71 ms) | `TensorPrimitives`: **41줄** (213.55 ms) | CacheBlocked: **89줄** (38.06 ms) |
| **1D 토크나이저** | `translate+split`: **5줄** (780.50 ms) | `Split+Dict`: **14줄** (526.68 ms) | `SearchValues+Span`: **23줄** (247.16 ms) |
| **1E 다익스트라** | `heapq`: **30줄** / Numba: **72줄** (48.44 ms) | `PriorityQueue`: **36줄** (43.97 ms) | StructHeap: **97줄** (41.58 ms) |
| **1F 동시성** | `mp`: **15줄** / Numba `prange`: **19줄** (1.31 ms) | `Parallel.For`: **22줄** (1.41 ms) | `Channel+async`: **44줄** (3.76 ms) |

## Track 2 & 3 (GPU 커널 · 런치 오버헤드): 순수 C# PTX는 빠르지만 CUDA Graph가 호스트를 지운다

Track 2는 RTX 4090의 72 MB L2 캐시가 메모리 대역폭을 부풀리지 않도록 매 반복 직전에 256 MB 더미 GPU 버퍼를 덮어써 L2를 비운 뒤 쟀다.

**2A(Black-Scholes 1,000만 건)**에서 순수 C#을 ILGPU(`O2` + `MathMode.Fast`)로 NVIDIA PTX까지 컴파일하니 **0.30 ms**(초당 333.6억 건)로 CuPy CUDA C(**0.30 ms**)와 동급이고 Triton(**0.33 ms**), `torch.compile`(**0.35 ms**)을 근소하게 앞섰다. PyTorch Eager는 **5.34 ms**였다. **2B(4K 5×5 가우시안 Conv2D)**에서는 단순 글로벌 메모리 ILGPU가 **4.42 ms**였지만, 16×16 스레드 블록이 20×20 `SharedMemory` 타일을 올리도록 고치자 **13.4배 빨라진 0.33 ms**로 PyTorch cuDNN(**0.36 ms**)을 앞섰다. 1·2위는 여전히 CuPy CUDA C(**0.18 ms**)와 Triton(**0.21 ms**)이었다. **2C(GPU RAG 코사인)**는 PyTorch(**0.79 ms**)와 TorchSharp(**0.77 ms**) 둘 다 cuBLAS GEMM을 타서 비겼고, 직접 짠 Triton(**20.76 ms**)과 ILGPU(**72.30 ms**)는 cuBLAS 근처에도 못 갔다.

**Track 3(초소형 `N=1024` GPU 연산 10,000회)**에서는 **PyTorch CUDA Graph가 16.73 ms**로 1등이었다. 1만 번의 연산을 그래프로 녹화해 GPU 안에서 재생하니 호스트 언어 자체가 사라진다. 그래프 없이 호스트에서 1만 번 직접 쏠 때는 **C# ILGPU(25.84 ms)**가 CuPy(**45.43 ms**), PyTorch Eager(**101.61 ms**), Numba CUDA(**301.54 ms**)를 모두 앞섰고, TorchSharp Eager(**99.27 ms**)는 LibTorch C++ 디스패처 비중이 커서 PyTorch Eager와 비겼다.

## Track 4 & 5 (추론 · 학습): E2E 서빙은 C#, 트랜스포머 학습은 Python

두 언어 모두 똑같은 `vision_net.onnx`(ResNet풍 CNN)와 `embed_net.onnx`(6층 Transformer)를 불러왔다. 순수 GPU 추론에서는 **언어보다 `IoBinding` 유무가 훨씬 컸다.** CUDA 메모리에 입출력을 고정하니 Batch=64에서 Python ORT는 **119.33 ms → 60.28 ms**, C# ORT는 **91.15 ms → 60.33 ms**로 줄었다. Batch=1(`4A`)에서는 C# ORT `IoBinding`(**35.99 ms**)이 Python ORT `IoBinding`(**41.88 ms**)보다 1.16배, `torch.compile`(**101.05 ms**)보다 **2.81배** 빨랐다. Batch=64는 `torch.compile`(**52.86 ms**, 첫 컴파일 3.66초)이 1등이었고, Transformer(`4B`)는 C#(**49.48 ms**)과 Python(**49.86 ms**)이 비겼다.

격차가 확 벌어진 곳은 **4C(실서비스 E2E 서빙)**였다. 원본 `uint8` 224×224 이미지 256장을 `CPU HWC→NCHW 정규화 → GPU ORT 추론 → CPU Softmax·Top-5`까지 한 번에 돌리자 1스레드에서 C#(`ArrayPool<float>` + ORT GPU)이 **129.26 ms**(1,980 req/s)로 Python **311.74 ms**(821 req/s)보다 **2.41배** 빨랐다. 8스레드에서는 C# **40.13 ms**(6,379 req/s) 대 Python **128.84 ms**(1,987 req/s)로 **3.21배** 벌어졌고, 호스트 RAM도 783 MB 덜 썼다(1,144 MB vs 1,927 MB).

![Track 4 GPU 추론 서빙 대 Track 5 딥러닝 학습 결과 비교](assets/fig3_gpu_serving_vs_training_ko.png)

Track 5 학습은 숨은 정밀도 차이를 없애려 두 단계로 나눠 쟀다. **5A 엄격 FP32(양쪽 모두 `allow_tf32 = false`)**에서는 ConvNet + CPU 이미지 증강 DataLoader(C# **744.48 ms** vs Python **748.22 ms**)와 6층 Mini-GPT(Python **1238.69 ms** vs C# **1251.23 ms**) 둘 다 1% 이내로 비겼다. **5B 풀파워(양쪽 모두 `allow_tf32 = true` + 네이티브 `scaled_dot_product_attention`)**에서도 ConvNet은 CPU 증강과 cuDNN이 이미 병목이라 **566.46 ms**(C# 콜드 0.88초) 대 **566.90 ms**(Python 콜드 8.26초)로 비겼다. 하지만 **6층 Mini-GPT(`vocab=4096, d=384, L=6, H=6, seq=256`)**에서는 Python `torch.compile` + SDPA + BF16 AMP + fused AdamW가 **455.16 ms(초당 71.99만 토큰)**를 찍어, 컴파일러와 AMP가 없는 C# TorchSharp(**936.74 ms**, 초당 34.98만 토큰)보다 **2.06배** 빨랐다.

| 종목 | 언어 | 구현 | 중앙값 (ms) | 콜드 (ms) | 피크 RAM (MB) | 측정 VRAM (MB)\* |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **5A ConvNet FP32** | Python | PyTorch Eager (4W) | 748.22 | 1,150.1 | 1,447 | 753 *(alloc)* |
| **5A ConvNet FP32** | C# | TorchSharp Eager (Par) | 744.48 | 1,258.9 | 1,223 | 1,620 *(smi)* |
| **5A Mini-GPT FP32** | Python | PyTorch Eager | 1,238.69 | 1,394.9 | 1,530 | 2,171 *(alloc)* |
| **5A Mini-GPT FP32** | C# | TorchSharp Eager | 1,251.23 | 1,304.3 | 1,306 | 3,076 *(smi)* |
| **5B ConvNet 풀파워** | Python | PyTorch `compile`+BF16 | 566.90 | 8,261.8 | 1,934 | 659 *(alloc)* |
| **5B ConvNet 풀파워** | C# | TorchSharp TF32+BF16 | 566.46 | 881.3 | 1,593 | 3,086 *(smi)* |
| **5B Mini-GPT 풀파워** | Python | PyTorch `compile`+SDPA+BF16 | **455.16** | 8,921.0 | 1,987 | **1,505** *(alloc)* |
| **5B Mini-GPT 풀파워** | C# | TorchSharp SDPA+TF32+BF16 | 936.74 | 890.8 | 1,593 | 3,104 *(smi)* |

*\*VRAM 참고: Python은 매 종목마다 초기화한 `torch.cuda.max_memory_allocated()`(실제 활성 텐서 피크 — `torch.compile` + BF16 AMP로 Mini-GPT 피크가 2,171 MB → 1,505 MB로 30.7% 감소)를 기록했다. TorchSharp 0.107.0은 해당 API가 없어 프로세스 전체 `nvidia-smi` 예약 VRAM(CUDA 컨텍스트 + 같은 프로세스 이전 실행의 LibTorch 캐시 풀 포함)을 기록했으므로 절대 MB를 1:1로 직접 비교하면 안 된다.*

TorchSharp `0.107.0`으로 Track 3~5를 짜면서 실제로 밟은 함정도 셋 있었다. 첫째, .NET GC는 작은 C# 래퍼 객체 크기만 볼 뿐 GPU VRAM 몇 GB를 점유했는지 몰라, 학습 루프에서 `using var _ = torch.NewDisposeScope()`를 빠뜨리면 금방 OOM이 난다. 둘째, `using var t = buf.mul_(alpha)`처럼 쓰면 첫 바퀴에 `buf` 자체가 해제돼 `Tensor invalid -- empty handle`로 죽고, 긴 루프에서는 중간마다 `MoveToOuterDisposeScope()`와 `DisposeEverythingBut(buf)`를 직접 불러 정리해야 한다. 셋째, `TorchSharp.dll 0.107.0`을 리플렉션으로 열어 보니 `torch.compile`과 `autocast`·`GradScaler`가 아직 없고, `scaled_dot_product_attention`의 causal 인자 이름은 `0.107.0`에서 실제로 `is_casual`로 오타가 나 있었다.

## 그래서 어디에 뭘 쓰는 게 맞나

파이토치를 C#으로 갈아엎을 이유는 없고, 반대로 GPU 주변 코드까지 전부 Python으로 버틸 이유도 없다. 모델 학습, 커스텀 CUDA 커널, BLAS 중심 선형대수는 Python에 두는 게 맞다 — `torch.compile`, BF16 AMP, fused AdamW, CUDA Graph, Triton·CuPy, 그리고 컨테이너 cgroup에 맞춰 `OPENBLAS_NUM_THREADS`를 묶은 NumPy가 더 짧은 코드로 1.5~2배 속도를 뽑고 VRAM 수동 해제 스트레스도 없다. 대신 모델 바깥의 서빙과 데이터 파이프라인 — CPU 전·후처리가 섞인 멀티스레드 ONNX GPU 서빙(**8스레드 3.21배, RAM 783 MB 절약**), 문자열·JSON·토크나이저·그래프 CPU 파이프라인(**2.8~5.6배**), GIL·pickle IPC 없는 공유 메모리 동시성(`Parallel.For`·`Channel<T>`), 그리고 2 ms 만에 뜨는 단일 NativeAOT 도구 — 에서는 현대 C#(.NET 11)이 분명한 이점을 낸다.

89건 전체는 RunPod Secure Cloud(`US-NC-1`) — `NVIDIA GeForce RTX 4090`(24 GB, 드라이버 `595.112.07`, CUDA `12.8.93`), `AMD EPYC 75F3`(cgroup v2 14스레드, 62 GB RAM), Ubuntu 24.04, Python `3.12.3`(`torch 2.8.0+cu128`, `triton 3.4.0`, `cupy 14.2.0`, `numpy 2.5.4`, `numba 0.68.1`, `orjson 3.13.0`, `onnxruntime-gpu 1.26.0`), .NET SDK `11.0.100`(`ILGPU 1.5.3`, `OnnxRuntime.Gpu.Linux 1.26.0`, `TorchSharp-cuda-linux 0.107.0`)에서 측정했다. 임시 Pod 2대 합산 실비용은 **약 $0.32(약 450원)**였다.

---

> **공동 집필 및 재현성 고지:** 이 독립 벤치마크 아티클은 `hobby-programmer-5000`이 기획·검토하고 AI 엔지니어링 공저자(**Google Antigravity**)가 코드 구현, RunPod 실측, 체크섬 감사, 차트 제작을 함께 맡아 작성했습니다. 전체 소스 코드, 결정적 데이터 생성기, 89건 원본 JSON(체크섬 경고 0건), 인터랙티브 영/한 뷰어는 [hobby-programmer-5000/py-vs-csharp-rtx4090](https://github.com/hobby-programmer-5000/py-vs-csharp-rtx4090)에서 그대로 재현할 수 있습니다.

---

## 참고문헌

- Devmobasa. *How Fast Is C#?* https://devmobasa.github.io/how-fast-is-csharp/
- Microsoft. *.NET Performance Improvements & Dynamic PGO / NativeAOT Documentation.* https://learn.microsoft.com/en-us/dotnet/core/deploying/native-aot/
- Microsoft. *ONNX Runtime IOBinding API (C# & Python).* https://onnxruntime.ai/docs/performance/tune-performance.html
- PyTorch Team. *torch.compile, CUDA Graphs, and Scaled Dot-Product Attention Documentation.* https://pytorch.org/docs/stable/torch.compiler.html
- ILGPU Project. *ILGPU — High-Performance .NET GPU Compiler for CUDA PTX.* https://github.com/m4rs-mt/ILGPU
- .NET Foundation. *TorchSharp — .NET Bindings for LibTorch.* https://github.com/dotnet/TorchSharp
- Benchmark Repository & Raw JSONs. *hobby-programmer-5000/py-vs-csharp-rtx4090.* https://github.com/hobby-programmer-5000/py-vs-csharp-rtx4090
