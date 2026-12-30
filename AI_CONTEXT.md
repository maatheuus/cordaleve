# AI_CONTEXT.md — CordaLeve

## 1. Business Logic & Product Overview
**CordaLeve** é um PWA (Progressive Web App) 100% local-first e offline-capable para rastreamento automático de treinos de pular corda direto no navegador mobile/desktop, focado em baixíssimo consumo de bateria (tela OLED `#000000` e processamento leve) e privacidade total (nenhum vídeo, áudio ou dado pessoal sai do aparelho).

- **Modos de Detecção**:
  - **Câmera leve (`camera`)**: Diferença de luminância quadro a quadro em resolução reduzida (`64×48 px` a ~15 Hz) calculando o centroide vertical do movimento, com proteção contra câmera tremendo (`>60%` de pixels em movimento) e caminhada horizontal (`DriftGuard`). Suporta opcionalmente travamento/retomada por gestos de mão (`punho fechado` por 1,5 s pausa; `mão aberta` por 1,5 s retoma) via MediaPipe `HandLandmarker` (~3,5 fps).
  - **No bolso (`pocket`)**: Magnitude do acelerômetro (`DeviceMotionEvent` em unidades de `g`), com contagem regressiva configurável (`0s`, `5s`, `10s`) para guardar o aparelho.
- **Pipeline de Detecção (`JumpEngine`)**:
  - Filtro passa-faixa Dual-EMA (~0,8 Hz a ~5,0 Hz) + rastreamento de vale + período refratário (`180 ms`).
  - Validação de periodicidade (3 picos consecutivos entre `250 ms` e `750 ms` com baixo coeficiente de variação).
  - Histerese temporal baseada em `performance.now()`: `idle` → `jumping` → `paused` (`>1,2 s` sem pico, descontando cauda ociosa) → `idle` (`>2,5 s`, fechando a série `JumpSet`).
- **Estruturas de Treino (`WorkoutPlan`)**:
  - `free` (Livre), `goal` (Meta por minutos ativos ou número de pulos) e `hiit` (Rounds configuráveis de trabalho ativo + descanso), além de templates rápidos de 1 toque (`Aquecimento 3m`, `500 pulos`, `Tabata 8×20s/10s`, `HIIT Clássico`, `Endurance 15m`).
- **Ergonomia, Análise e Backup Local**:
  - **Trava de Toque OLED (`PocketTouchLockOverlay`)**: Cortina `#000000` pura durante o treino (destrava segurando 1,5 s) para evitar cliques acidentais no bolso mantendo `WakeLock` e sensores ativos.
  - **Metrônomo de Cadência (`useCadencePacer`)**: Pulso sonoro Web Audio opcional (`110`, `130`, `150`, `170 BPM`) ajustável nos Ajustes ou ao vivo durante o treino.
  - **Recordes Pessoais (`PersonalRecordsService`), Calorias (`CalorieEstimator`) e Fadiga**: Detecção automática de PRs em relação ao histórico anterior, cálculo de kcal via METs reais por cadência (com peso corporal opcional salvo apenas localmente) e análise de consistência/fadiga entre séries.
  - **Exportação de Captura PNG (`1080p`) e Backup JSON**: Renderização Canvas 2D local (`4:5` e `9:16` em temas OLED/Claro) com Web Share/Clipboard/Download, além de exportação CSV/JSON e restauração JSON deduplicada e sanitizada.

---

## 2. Tech Stack & Package Management
- **Runtime / Framework**: React 19 + TypeScript (`strict: true`) + Vite 8
- **Estilização**: Tailwind CSS v4 (`@tailwindcss/vite`) + CSS Custom Properties (`--bg`, `--surface`, `--accent`, `--active`, `--paused`, `--danger`)
- **Estado Global**: Zustand (`zustand`) com seletores granulares
- **Visão Computacional Opcional**: `@mediapipe/tasks-vision` (carregado sob demanda via `import()` dinâmico)
- **Persistência Local**: IndexedDB (`cordaleve-db`) com fallback validado em `localStorage`
- **PWA / Offline**: Manifest estático (`public/manifest.webmanifest`) + Service Worker próprio com versionamento por build (`public/sw.js`, registrado apenas em produção) + captura pré-hidratação (`public/pwa-init.js`)
- **Package Manager**: **Yarn** (`yarn.lock`)

---

## 3. Design Patterns & DDD Architecture

O código segue **Domain-Driven Design (DDD)** e **Clean Architecture**, dividido em 4 camadas estritas dentro de `src/`:

```text
src/
├── domain/                  # Regras de negócio puras (zero dependências de React, DOM ou Storage)
│   ├── shared/              # Guards, clamping numérico, sanitização de IDs/notas e CSPRNG UUID
│   ├── navigation/          # AppRoute (parser/serializer de rotas/query params, breadcrumbs e títulos)
│   ├── detection/           # Subdomínio de Processamento de Sinal e Detecção
│   │   ├── types.ts         # Tipos de domínio e validação de CalibrationData
│   │   └── services/        # SignalFilter, DriftGuard, PeriodicityClassifier, HandGestureClassifier, JumpEngine
│   ├── workout/             # Subdomínio de Treinos, Séries, HIIT e Estatísticas
│   │   ├── entities/        # WorkoutSession, JumpSet, ActiveCheckpoint + factories e sanitizers
│   │   ├── value-objects/   # WorkoutPlan (+ presets), WorkoutCaptureSpec (4:5 & 9:16)
│   │   ├── services/        # HiitStateMachine, WorkoutStatsService, WorkoutTextFormatter,
│   │   │                    # CalorieEstimator (METs), PersonalRecordsService (PRs)
│   │   └── repositories/    # Contratos IWorkoutRepository e ICheckpointRepository
│   └── settings/            # Subdomínio de Preferências (AppSettings + sanitizeAppSettings)
├── infrastructure/          # Adaptadores concretos para APIs do navegador e persistência
│   ├── navigation/          # urlRouterAdapter (History API pushState/replaceState/popstate + depth)
│   ├── storage/             # safeJson (anti-Prototype Pollution), IndexedDB e LocalStorage repositories
│   ├── export/              # WorkoutExporter (CSV/JSON), WorkoutBackupImporter (restore seguro),
│   │                        # workoutCanvasRenderer (PNG 1080p), workoutImageShareAdapter
│   ├── sensors/             # cameraMotionAdapter, pocketMotionAdapter, mediaPipeGestureAdapter
│   ├── feedback/            # audioCueAdapter (Web Audio), speechAdapter (Web Speech), hapticAdapter
│   └── theme/               # themeDomAdapter
├── application/             # Orquestração de casos de uso, estado global e hooks de aplicação
│   ├── stores/              # Zustand: useSettingsStore, useWorkoutHistoryStore, useNavigationStore
│   └── hooks/               # useWorkoutOrchestrator, useMotionSensorStream, useHandGestureLock,
│                            # usePocketCountdown, useCalibrationSession, useWorkoutScreenshot, useCadencePacer
└── presentation/            # Interface React desacoplada, componentes pequenos e acessíveis
    ├── components/
    │   ├── layout/          # AppHeader, BreadcrumbBar, MobileTabBar, OfflineBanner, AppErrorBoundary
    │   └── shared/          # DiagnosticsPanel, HoldToStopButton, InstallAppButton, PWAInstallButton, IOSInstallDialog
    ├── features/            # Telas divididas por feature: home/, workout/, calibration/, history/, summary/, settings/
    ├── formatters/          # workoutFormatters (datas, timers, rótulos de UI)
    └── hooks/               # Hooks de plataforma UI: useWakeLock, useOnlineStatus, usePWAInstall
```

### Regras Arquiteturais
1. **`domain/` nunca importa de `application/`, `infrastructure/` ou `presentation/`**.
2. **Arquivos pequenos e coesos**: Componentes visuais não devem misturar máquinas de estado complexas ou gerenciamento direto de hardware; extraia para hooks em `application/hooks/` ou serviços em `domain/`.
3. **Seletores Zustand granulares**: Sempre assine apenas a fatia necessária (`useSettingsStore((s) => s.settings.theme)`) para evitar re-renderizações desnecessárias.

---

## 4. Security & Privacy Guidelines
- **Content Security Policy (CSP) & Security Headers**:
  - Definidos em `vite.config.ts` (dev/preview), `vercel.json` (Vercel) e `public/_headers` (Cloudflare Pages/Netlify).
  - Nenhum `<script>` inline em `index.html` (inicialização de tema isolada em `/public/theme-init.js` e captura pré-hidratação de `beforeinstallprompt` em `/public/pwa-init.js`), permitindo `script-src` sem `'unsafe-inline'` em produção.
  - `Permissions-Policy` restringe explicitamente `microphone=()`, `geolocation=()`, `payment=()`, `usb=()`, habilitando apenas `camera=(self)`, `accelerometer=(self)` e `gyroscope=(self)`.
- **Validação de Fronteira & Anti-Prototype Pollution**:
  - Todo dado lido de `localStorage` ou `IndexedDB` passa por `safeJsonParse` (removendo `__proto__`, `constructor`, `prototype`) e pelos sanitizadores do domínio (`sanitizeAppSettings`, `sanitizeWorkoutSession`, `sanitizeCheckpoint`, `sanitizeWorkoutPlan`).
- **Prevenção contra CSV Injection (OWASP)**:
  - Campos textuais exportados em CSV passam por `sanitizeCsvTextCell` (neutralizando prefixos `=`, `+`, `-`, `@`, `\t`, `\r`).
- **Ciclo de Vida de Hardware**:
  - Tracks de câmera (`MediaStreamTrack.stop()`) e buffers de `<canvas>` são sempre encerrados e limpos imediatamente ao desmontar componentes, em erros de inicialização e no evento `pagehide`.

---

## 5. Styling & Code Conventions
- **Clean Code**: Early returns, funções pequenas com responsabilidade única, nomes semânticos explícitos e ausência de `any`.
- **Renderização Condicional Segura**: Prefira ternários explícitos (`cond ? <A /> : null`) em vez de `&&` com números para evitar renderização acidental de `0`.
- **Overlays Nativos**: Modais devem usar o elemento HTML nativo `<dialog>` com `showModal()`, `closedby="any"` (com fallback para Safari) e `overscroll-behavior: contain`.
- **Design OLED & Acessibilidade**: Alvos de toque com mínimo de `42px–44px`, números cronométricos com `.font-mono-tabular` (`tabular-nums`) e suporte a `prefers-reduced-motion`.
