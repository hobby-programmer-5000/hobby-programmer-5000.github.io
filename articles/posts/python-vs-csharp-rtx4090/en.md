# Python vs Modern C# on an RTX 4090: 89 Benchmarks from CPU Parsing to Transformer Training

Scrolling through [how-fast-is-csharp](https://devmobasa.github.io/how-fast-is-csharp/), a half-serious question popped into my head: if .NET 11 and NativeAOT now run alongside C, C++, and Rust on CPU data structures, should anyone rewrite PyTorch in C#?

The short answer is no. PyTorch already executes its tensor math in C++ and CUDA.

The better question is where Python and modern C# actually pull apart when neither side cheats. Usually, language benchmarks either pit a bare Python `for` loop against SIMD C# and declare a 100× blowout, or they compare only `torch.matmul` and declare a tie. Instead of picking one lane, we rented ephemeral RunPod `RTX 4090` / `AMD EPYC 75F3` pods (~22 minutes across two runs, **~$0.32 total**), brought real production tools for both languages, and timed **19 workloads across 5 tracks (89 individual runs)**. Every comparable output checksum matched across Python and C# with zero warnings.

## The 7–6–6 scoreboard neither side expected

Python brought NumPy, Numba (`@njit`, `nogil`, `prange`), `orjson`, Triton, CuPy RawKernel, ONNX Runtime GPU (`IoBinding`), and `torch.compile` + BF16 AMP. C# brought .NET 11 CoreCLR JIT and NativeAOT (`IlcInstructionSet=native`), both ordinary idiomatic code and Span/SIMD-tuned code (`Utf8JsonReader`, `GeneratedRegex`, `SearchValues<char>`, `TensorPrimitives`, `PriorityQueue`, `Channel<T>`), plus ILGPU, `OnnxRuntime.Gpu`, and TorchSharp `0.107.0`.

When the dust settled on all 19 workloads, **6 tied within 2%** (calling the same NVIDIA libraries under the hood), **C# won 7 clearly**, and **Python won 6 clearly**.

![Head-to-head log2 speedup across all 19 workloads on RTX 4090 and AMD EPYC 75F3](assets/fig1_scoreboard_19_workloads.png)

| Track | Workload | Fastest Python | Py (ms) | Fastest C# | C# (ms) | Result |
| :--- | :--- | :--- | :---: | :--- | :---: | :---: |
| **T1 CPU** | NDJSON parse & aggregate (250k lines) | `orjson` (Rust) | 269.84 | JIT `Utf8JsonReader` | 95.97 | **C# 2.81×** |
| **T1 CPU** | Regex log extract (250k lines) | stdlib `re` | 94.88 | JIT `GenRegex ZeroAlloc` | 17.02 | **C# 5.57×** |
| **T1 CPU** | RAG cosine Top-10 (200k × 768, 32Q) | NumPy BLAS (14T) | 32.71 | JIT CacheBlocked SIMD | 38.06 | **Python 1.16×** |
| **T1 CPU** | Custom tokenizer & vocab (4.75M toks) | `translate+split+Counter` | 780.50 | JIT `SearchValues+Span` | 247.16 | **C# 3.16×** |
| **T1 CPU** | CSR Dijkstra (150k nodes, 900k edges) | Numba `@njit` heap | 48.44 | JIT Custom StructHeap | 41.58 | **C# 1.17×** |
| **T1 CPU** | Multi-core & async pipeline (4,096 × 8 KB) | Numba `@njit prange` | 1.31 | NativeAOT `Parallel.For` | 1.41 | **Python 1.07×** |
| **T2 GPU** | Black-Scholes (10M options) | CuPy RawKernel | 0.30 | ILGPU O2+FastMath | 0.30 | **Tie (1.02×)** |
| **T2 GPU** | 4K 5×5 Gaussian Conv2D | CuPy RawKernel | 0.18 | ILGPU SharedMem Tiled | 0.33 | **Python 1.82×** |
| **T2 GPU** | GPU RAG cosine (200k × 768, 32Q) | PyTorch cuBLAS | 0.79 | TorchSharp cuBLAS | 0.77 | **Tie (1.02×)** |
| **T3 GPU** | 10,000 tiny GPU ops (`N=1024`) | PyTorch CUDA Graph | 16.73 | ILGPU (10k launches) | 25.84 | **Python 1.54×** |
| **T4 Infer** | Vision CNN pure GPU (`B=1 × 100`) | ORT GPU IoBinding | 41.88 | ORT GPU IoBinding | 35.99 | **C# 1.16×** |
| **T4 Infer** | Vision CNN pure GPU (`B=64 × 10`) | PyTorch `torch.compile` | 52.86 | ORT GPU IoBinding | 60.33 | **Python 1.14×** |
| **T4 Infer** | 6L Transformer pure GPU (`B=32 × 20`) | ORT GPU IoBinding | 49.86 | ORT GPU IoBinding | 49.48 | **Tie (1.01×)** |
| **T4 Infer** | End-to-end serving, 256 imgs (1T) | NumPy + ORT GPU | 311.74 | `ArrayPool` + ORT GPU | 129.26 | **C# 2.41×** |
| **T4 Infer** | End-to-end serving, 256 imgs (8T) | NumPy + ORT GPU | 128.84 | `Parallel` + ORT GPU | 40.13 | **C# 3.21×** |
| **T5 Train** | ConvNet + CPU DataLoader (strict FP32) | PyTorch Eager (4W) | 748.22 | TorchSharp Eager (Par) | 744.48 | **Tie (1.01×)** |
| **T5 Train** | 6L Mini-GPT (strict FP32) | PyTorch Eager | 1238.69 | TorchSharp Eager | 1251.23 | **Tie (1.01×)** |
| **T5 Train** | ConvNet + DataLoader (full power) | PyTorch `compile`+BF16 | 566.90 | TorchSharp TF32+BF16 | 566.46 | **Tie (1.00×)** |
| **T5 Train** | 6L Mini-GPT (full power) | PyTorch `compile`+SDPA+BF16 | 455.16 | TorchSharp SDPA+TF32+BF16 | 936.74 | **Python 2.06×** |

## Track 1 (CPU): memory layout, a Docker cgroup trap, and Python concurrency's split personality

To keep C# honest, every single Track 1 workload runs **both** ordinary idiomatic C# and Span/SIMD-tuned C# side by side. Looking at both curves explains far more than a single winner column.

On strings, parsing, and application data structures, C# held a wide margin — though not automatically. In **1A (NDJSON, 250k lines / 34.7 MB)**, C# JIT `Utf8JsonReader` finished in **95.97 ms** (2.60M lines/s), and ordinary `System.Text.Json` source generation hit **145.68 ms**. Rust-backed Python `orjson` took **269.84 ms** (2.81× slower than `Utf8JsonReader`), because even after Rust parses each line quickly, Python still allocates a `dict` per row and runs the filter loop in bytecode. Standard `json` sat at **804.57 ms**. In **1B (Regex)**, plain `[GeneratedRegex]` with `rx.Matches` allocated 83,588 `Match` and `Group` objects on the heap and ran at **119.52 ms** (JIT) / **100.47 ms** (NativeAOT) — *slower* than Python's C-backed `re` (**94.88 ms**). Switching to zero-alloc `EnumerateMatches(ReadOnlySpan<char>)` dropped C# to **17.02 ms** (**5.57× faster than Python**). In **1D (Custom delimiter tokenizer & vocab count, 4.75M tokens, 681k unique terms)**, where no one-call C library fits, even plain C# `Split+Dictionary` (**526.68 ms**) beat Python `translate+split+Counter` (**780.50 ms**), and SIMD `SearchValues<char>` + `Dictionary.GetAlternateLookup<ReadOnlySpan<char>>` cut C# to **247.16 ms** (**3.16× faster**).

Then **1C (CPU RAG Top-10, 200k × 768 embeddings, 32 queries)** handed us the biggest surprise of the entire run. On our first attempt inside the RunPod container, OpenBLAS ignored the container's Linux cgroup v2 CPU quota (`1360000 100000` = 14 vCPUs) and spawned 128 threads for the host's dual-socket EPYC, thrashing to **109.41 ms** while cgroup-aware .NET ran cleanly on 14 threads. Once we explicitly pinned `OPENBLAS_NUM_THREADS=14` and `OMP_NUM_THREADS=14`, **Python NumPy BLAS plummeted 3.3× to 32.71 ms (195.7M dots/s)** — beating our hand-tiled 89-line C# L2 CacheBlocked SIMD kernel (**38.06 ms**) by **1.16×** in 11 lines of code. Naive per-query C# `TensorPrimitives.Dot` (re-streaming 586 MB of vectors 32 times) ran at **213.55 ms** (AOT) / **315.93 ms** (JIT), while Numba `@njit(parallel=True)` trailed at **351.29 ms** plus a 1.75 s LLVM compile cold start. If you run NumPy inside Docker or Kubernetes without setting `OPENBLAS_NUM_THREADS`, you can silently lose 3× throughput.

![Track 1 CPU: idiomatic vs tuned C# across 1A–1E, and 1F concurrency pipeline breakdown](assets/fig2_cpu_idiomatic_vs_tuned.png)

Graph search and concurrency drew the exact same boundary between Python's standard runtime and Numba's native escape hatch. In **1E (CSR Dijkstra, 150k nodes, 900k edges)**, Python `stdlib heapq` took **551.36 ms**. Rewriting the binary heap as flat NumPy arrays inside Numba `@njit` brought Python down to **48.44 ms** — within 16% of C# JIT `Custom StructHeap` (**41.58 ms**) and standard BCL `PriorityQueue` (**43.97 ms** JIT / **44.80 ms** AOT), at the cost of 72 lines of manual heap code and a **534.5 ms** LLVM cold start. In **1F (4,096 × 8 KB FNV-1a chunks across 14 threads)**, C# NativeAOT `Parallel.For` took **1.41 ms** (cold **1.8 ms**) and bounded `Channel<int>` + `async/await` took **3.76 ms**. Python's standard concurrency tools sat orders of magnitude behind: pre-warmed `multiprocessing` took **170.54 ms** (45× slower than `Channel+async`), `asyncio.Queue` took **1,478.87 ms** (393× slower), and 14-thread `threading` hit GIL contention at **2,608.27 ms** (slower than single-threaded `asyncio`). Even calling `@njit(nogil=True)` per chunk through a reused `ThreadPoolExecutor` stuck at **179.30 ms** because 4,096 Python Future dispatches dominated the work. Only moving the entire loop into Numba `@njit(parallel=True)` + `prange` matched C# at **1.31 ms** — trading NativeAOT's **1.8 ms** cold start for a **643.3 ms** LLVM compile and flat numeric arrays.

One .NET 11 twist showed up across all six CPU workloads: **CoreCLR JIT with Dynamic PGO beat NativeAOT in steady-state speed on 5 of 6 CPU tasks (by 9–23%)**, while **NativeAOT won RAM, cold start, and multi-core `1F` (`Parallel.For` / `Channel+async`) by 2×–4×**.

| Workload | Python Best (LoC / ms) | Idiomatic C# (LoC / ms) | Span/SIMD C# (LoC / ms) |
| :--- | :---: | :---: | :---: |
| **1A NDJSON** | `orjson`: **21** (269.84 ms) | STJ SourceGen: **33** (145.68 ms) | `Utf8JsonReader`: **51** (95.97 ms) |
| **1B Regex** | stdlib `re`: **9** (94.88 ms) | `GeneratedRegex`: **14** (100.47 ms) | `EnumerateMatches`: **21** (17.02 ms) |
| **1C RAG Top-10** | NumPy BLAS: **11** (32.71 ms) | `TensorPrimitives`: **41** (213.55 ms) | CacheBlocked: **89** (38.06 ms) |
| **1D Tokenizer** | `translate+split`: **5** (780.50 ms) | `Split+Dict`: **14** (526.68 ms) | `SearchValues+Span`: **23** (247.16 ms) |
| **1E Dijkstra** | `heapq`: **30** / Numba: **72** (48.44 ms) | `PriorityQueue`: **36** (43.97 ms) | StructHeap: **97** (41.58 ms) |
| **1F Concurrency** | `mp`: **15** / Numba `prange`: **19** (1.31 ms) | `Parallel.For`: **22** (1.41 ms) | `Channel+async`: **44** (3.76 ms) |

## Tracks 2 & 3 (GPU Kernels & Launch Overhead): C# compiles straight to fast PTX, but CUDA Graphs erase the host

Every Track 2 iteration flushed a 256 MB dummy GPU buffer before timing so the RTX 4090's 72 MB L2 cache wouldn't disguise DRAM bandwidth.

On **2A (Black-Scholes, 10M options)**, pure C# compiled straight to NVIDIA PTX via ILGPU (`OptimizationLevel.O2` + `MathMode.Fast`) hit **0.30 ms** (**33.36 billion options/s**), dead even with CuPy RawKernel CUDA C (**0.30 ms**), ahead of Triton (**0.33 ms**) and `torch.compile` (**0.35 ms**), and 17.8× faster than eager PyTorch (**5.34 ms**). On **2B (4K 5×5 Gaussian Conv2D)**, naive global-memory ILGPU took **4.42 ms**; adding a 16×16 thread-block kernel with a 20×20 `SharedMemory` halo tile cut ILGPU **13.4× to 0.33 ms**, slightly edging PyTorch `F.conv2d`/cuDNN (**0.36 ms**), while CuPy CUDA C (**0.18 ms**) and Triton (**0.21 ms**) stayed quickest. On **2C (GPU RAG Cosine)**, PyTorch (**0.79 ms**) and TorchSharp (**0.77 ms**) both called cuBLAS GEMM and tied, leaving hand-written Triton (**20.76 ms**) and ILGPU (**72.30 ms**) in the dust.

In **Track 3 (10,000 tiny `N=1024` sequential GPU ops)**, **PyTorch CUDA Graph won at 16.73 ms** because replaying the captured graph on-device removes host language dispatch completely. For individual host launches without a graph, **C# ILGPU (25.84 ms)** beat CuPy (**45.43 ms**), PyTorch Eager (**101.61 ms**), and Numba CUDA (**301.54 ms**). C# TorchSharp Eager (**99.27 ms**) tied PyTorch Eager — once you route through LibTorch's eager dispatcher, C++ dispatch overhead dominates both.

## Tracks 4 & 5 (Inference & Training): C# owns end-to-end serving, Python owns Transformer training

Both languages loaded the exact same exported `vision_net.onnx` (ResNet-style CNN) and `embed_net.onnx` (6-layer Transformer). On pure GPU inference, **zero-copy `IoBinding` mattered far more than language**: pinning CUDA inputs and outputs cut Batch=64 ORT latency nearly in half for Python (**119.33 ms → 60.28 ms**) and by a third for C# (**91.15 ms → 60.33 ms**). On Batch=1 (`4A`), C# ORT `IoBinding` (**35.99 ms**) beat Python ORT `IoBinding` (**41.88 ms**) and ran **2.81× faster than `torch.compile`** (**101.05 ms**); on Batch=64, `torch.compile` took the lead at **52.86 ms** (after a 3.66 s compile); on the 6-layer Transformer (`4B`), C# (**49.48 ms**) and Python (**49.86 ms**) tied within 1%.

The gap opened wide in **4C (End-to-End Serving)** — pushing 256 raw `uint8` 224×224 images through real `CPU HWC→NCHW normalization → GPU ORT → CPU Softmax/Top-5`. On 1 thread, C# (`ArrayPool<float>` + ORT GPU) finished in **129.26 ms** (1,980 req/s) vs Python's **311.74 ms** (821 req/s), **2.41× faster**. On 8 threads, C# hit **40.13 ms** (6,379 req/s) vs Python's **128.84 ms** (1,987 req/s) — **3.21× faster while using 783 MB less host RAM (1,144 MB vs 1,927 MB)**.

![Track 4 inference serving vs Track 5 deep learning training on RTX 4090](assets/fig3_gpu_serving_vs_training.png)

Track 5 split training into two tiers so neither side had hidden precision flags. In **5A Strict FP32 (`allow_tf32 = false` on both sides)**, ConvNet + real CPU image augmentation DataLoader tied (C# **744.48 ms** vs Python **748.22 ms**) and 6-layer Mini-GPT tied (Python **1238.69 ms** vs C# **1251.23 ms**). In **5B Full Power (`allow_tf32 = true` + native `scaled_dot_product_attention` on both)**, ConvNet still tied at **566.46 ms** (C# cold 0.88 s) vs **566.90 ms** (Python cold 8.26 s) because CPU augmentation and cuDNN convs already saturated the step. On **6-layer Mini-GPT (`vocab=4096, d=384, L=6, H=6, seq=256`)**, Python's `torch.compile` + SDPA + BF16 AMP + fused AdamW hit **455.16 ms (719.9k tok/s)**, while C# TorchSharp (SDPA + TF32 + pure BF16, no compiler or AMP) ran at **936.74 ms (349.8k tok/s)** — **2.06× slower**.

| Workload | Lang | Implementation | Median (ms) | Cold (ms) | Peak RAM (MB) | Reported VRAM (MB)\* |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| **5A ConvNet FP32** | Python | PyTorch Eager (4W) | 748.22 | 1,150.1 | 1,447 | 753 *(alloc)* |
| **5A ConvNet FP32** | C# | TorchSharp Eager (Par) | 744.48 | 1,258.9 | 1,223 | 1,620 *(smi)* |
| **5A Mini-GPT FP32** | Python | PyTorch Eager | 1,238.69 | 1,394.9 | 1,530 | 2,171 *(alloc)* |
| **5A Mini-GPT FP32** | C# | TorchSharp Eager | 1,251.23 | 1,304.3 | 1,306 | 3,076 *(smi)* |
| **5B ConvNet Full** | Python | PyTorch `compile`+BF16 | 566.90 | 8,261.8 | 1,934 | 659 *(alloc)* |
| **5B ConvNet Full** | C# | TorchSharp TF32+BF16 | 566.46 | 881.3 | 1,593 | 3,086 *(smi)* |
| **5B Mini-GPT Full** | Python | PyTorch `compile`+SDPA+BF16 | **455.16** | 8,921.0 | 1,987 | **1,505** *(alloc)* |
| **5B Mini-GPT Full** | C# | TorchSharp SDPA+TF32+BF16 | 936.74 | 890.8 | 1,593 | 3,104 *(smi)* |

*\*VRAM note: Python reports `torch.cuda.max_memory_allocated()` reset before each run, showing `torch.compile` + BF16 AMP cut Mini-GPT live tensor peak by 30.7% (2,171 MB → 1,505 MB). TorchSharp 0.107.0 does not expose `max_memory_allocated()`, so C# reports process-wide `nvidia-smi` reserved VRAM (including CUDA context and LibTorch's persistent caching pool from earlier runs in the same process). Do not compare those raw MB columns 1:1.*

Writing Tracks 3–5 in TorchSharp `0.107.0` also turned up three real ergonomic hazards you never think about in Python. First, the .NET GC only sees tiny managed wrapper objects, not gigabytes of CUDA tensors — forget `using var _ = torch.NewDisposeScope()` in a training loop and you hit OOM quickly. Second, writing `using var t = buf.mul_(alpha)` disposes `buf` itself on iteration 0 (`Tensor invalid -- empty handle`), while long loops require periodic `MoveToOuterDisposeScope()` and `DisposeEverythingBut(buf)` calls. Third, reflecting `TorchSharp.dll 0.107.0` confirmed there is no `torch.compile` and no `autocast` / `GradScaler` yet — and `scaled_dot_product_attention`'s causal flag is literally misspelled `is_casual` in `0.107.0`.

## Where each language actually belongs

Don't rewrite PyTorch in C#, and don't assume Python is automatically fine for everything wrapped around a GPU either. Keep model training, custom CUDA kernels, and BLAS-heavy linear algebra in Python — `torch.compile`, BF16 AMP, fused AdamW, CUDA Graphs, Triton/CuPy, and cgroup-pinned NumPy deliver 1.5–2× speed with less boilerplate and zero manual VRAM handle choreography. Put modern C# (.NET 11) around the model: multi-threaded ONNX GPU serving with CPU preprocessing (**3.21× faster at 8 threads, 783 MB less RAM**), string/JSON/tokenizer/graph CPU pipelines (**2.8–5.6× faster**), GIL-free shared-memory concurrency (`Parallel.For` / `Channel<T>`), and single-binary NativeAOT tools that cold-start in 2 milliseconds.

All 89 runs were measured on RunPod Secure Cloud (`US-NC-1`) — `NVIDIA GeForce RTX 4090` (24 GB, Driver `595.112.07`, CUDA `12.8.93`), `AMD EPYC 75F3` (14 container threads under cgroup v2, 62 GB RAM), Ubuntu 24.04, Python `3.12.3` (`torch 2.8.0+cu128`, `triton 3.4.0`, `cupy 14.2.0`, `numpy 2.5.4`, `numba 0.68.1`, `orjson 3.13.0`, `onnxruntime-gpu 1.26.0`), and .NET SDK `11.0.100` (`ILGPU 1.5.3`, `OnnxRuntime.Gpu.Linux 1.26.0`, `TorchSharp-cuda-linux 0.107.0`). Total RunPod spend across both ephemeral pods was **~$0.32**.

---

> **Co-authorship & Reproducibility Note:** This independent benchmark article was designed and reviewed by `hobby-programmer-5000` and co-authored with **Google Antigravity** (AI engineering co-author) for benchmark implementation, RunPod execution, checksum auditing, and visualization. All source code, deterministic data generators, raw JSON outputs (89 runs, 0 checksum warnings), and an interactive EN/KO explorer live at [hobby-programmer-5000/py-vs-csharp-rtx4090](https://github.com/hobby-programmer-5000/py-vs-csharp-rtx4090).

---

## References

- Devmobasa. *How Fast Is C#?* https://devmobasa.github.io/how-fast-is-csharp/
- Microsoft. *.NET Performance Improvements & Dynamic PGO / NativeAOT Documentation.* https://learn.microsoft.com/en-us/dotnet/core/deploying/native-aot/
- Microsoft. *ONNX Runtime IOBinding API (C# & Python).* https://onnxruntime.ai/docs/performance/tune-performance.html
- PyTorch Team. *torch.compile, CUDA Graphs, and Scaled Dot-Product Attention Documentation.* https://pytorch.org/docs/stable/torch.compiler.html
- ILGPU Project. *ILGPU — High-Performance .NET GPU Compiler for CUDA PTX.* https://github.com/m4rs-mt/ILGPU
- .NET Foundation. *TorchSharp — .NET Bindings for LibTorch.* https://github.com/dotnet/TorchSharp
- Benchmark Repository & Raw JSONs. *hobby-programmer-5000/py-vs-csharp-rtx4090.* https://github.com/hobby-programmer-5000/py-vs-csharp-rtx4090
