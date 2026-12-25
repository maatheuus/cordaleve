# Site que detecta quando você pula corda: é viável, desde que a detecção seja leve

**Sim, dá para fazer, e roda inteiro no navegador do celular.** O detalhe que muda o projeto é que o maior gasto de bateria vem da câmera ligada, não da IA. Por isso a melhor arquitetura não usa um modelo de pose pesado. Ela usa **detecção de movimento por diferença entre quadros em baixíssima resolução (cerca de 64×48 px, 10–15 fps) e procura o ritmo periódico do pulo (≈1,5–3,5 Hz)**. Para a bateria valer a sessão inteira, ofereça também um **modo "celular no bolso" com acelerômetro**, que gasta uma fração da energia. Os dois modos alimentam a mesma máquina de estados que liga e pausa o cronômetro.

## TL;DR

- **É viável no iOS Safari e no Android Chrome**, por HTTPS, com `getUserMedia` e processamento local. Há projetos abertos fazendo exatamente isso (Jumpy, aminnj/jumpcount, Jumprope-skips). Um deles teve resultado melhor com **detecção de movimento simples (51/51 pulos num clipe de teste) do que com o MediaPipe Pose (entre 5 e 60 no mesmo clipe)**.
- **A câmera é o vilão da bateria.** Num estudo com medidor de energia Monsoon num Nexus 6 (Wang et al., arXiv 2011.13075), gerar e exibir as imagens da câmera respondeu por **45,3%–70% da energia por quadro**. O processamento pesado (pose) piora a conta, mas não é o principal custo. Para economizar: resolução e taxa de quadros mínimas, nada de preview grande, tela preta e uma detecção que custe quase zero de CPU.
- **Recomendação:** faça um PWA em Next.js com dois modos. O "Câmera Leve" (diferença de quadros mais análise de periodicidade) é o padrão quando o celular fica apoiado. O "Bolso" usa o acelerômetro via `DeviceMotionEvent`: é o mais econômico, mas exige permissão por toque no iOS e tela ligada.\[1\] Deixe pose com IA (MoveNet Lightning ou MediaPipe Lite) só como modo opcional "preciso" ou de calibração.

## Key Findings

1. **O navegador dá conta.** `getUserMedia` exige HTTPS e, no iPhone, o `<video>` precisa dos atributos `playsinline`, `muted` e `autoplay`.\[2\]\[3\]\[4\] Para ler um quadro por vez existe o `requestVideoFrameCallback`, disponível no Safari iOS desde a versão 15.4.\[5\]\[6\] Para manter a tela acesa existe a Screen Wake Lock API: no Safari em aba desde o iOS 16.4, em web apps instalados na Tela de Início só desde o iOS 18.4, e no Chrome desde a versão 84.\[7\]\[8\]\[9\]\[10\]
2. **Modelos de pose funcionam, mas custam caro no navegador mobile.**
   - **MediaPipe Pose Landmarker:** os arquivos têm 5,5–5,8 MB (Lite) e 9,4 MB (Full), mais o runtime WASM.\[11\]\[12\]\[13\] O model card do Google (2021) mediu num Pixel 3, no app nativo, ≈44 fps em CPU e ≈49 fps em GPU para o Lite, ≈18/40 fps para o Full e ≈4/19 fps para o Heavy.\[14\]
   - **No navegador do Android a história é outra:** pelos benchmarks do TF.js repetidos pela PoseTracker (fonte de fornecedor), o BlazePose roda a ≈11–12 fps num Pixel 5.\[15\]
   - **MoveNet Lightning (TF.js):** ≈34 fps no Pixel 5 e ≈51 fps no iPhone 12.\[16\] Os pesos têm ≈4,8 MB (≈4,3 MB com gzip).\[17\]
3. **Para "está pulando ou não", pose é exagero.** O pulo de corda é um sinal vertical muito regular. A cadência usada em laboratório é 2,2 Hz (132 pulos/min, marcada por metrônomo), como num estudo com atletas de Muay Thai publicado na revista Sports (MDPI); outro estudo analisou 12 atletas jovens de elite a 100, 140 e 180 rpm. O projeto Jumprope-skips filtra o sinal de movimento na faixa de 0,8–5 Hz (48–300 pulos/min) e descarta ficar parado, mexer na corda e caminhar.\[18\]
4. **Não há medição publicada de bateria para pose contínua em navegador mobile**, nem para só manter a câmera aberta. Os melhores números indiretos vêm de apps nativos medidos com Monsoon:
   - Num Nexus 6, câmera mais um detector pequeno (MobileNet) no próprio aparelho puxaram **≈5,4 W do aparelho inteiro**.\[19\]
   - Só a câmera ligada em modo de foco custa **850–1500 mW** a mais.\[20\]
   - A potência da câmera sobe de **≈3000 mW (preview de 640×480) para ≈5000 mW (4160×3120)**.\[19\]\[21\]
   - Um sistema nativo de pose no iPhone XR (Pose-on-the-Go, Ahuja et al., CHI 2021) somou **≈5,3 W** e esvaziou a bateria de 11,12 Wh em **≈2 h**.
   - Já os sensores de movimento consomem **no máximo ≈30 mW**: medindo um Galaxy S III, Carroll e Heiser registraram ≈5 mW no acelerômetro e ≈30 mW no giroscópio, menos de 6% da potência total do sistema.
5. **Nada roda com a tela apagada ou em segundo plano.** A especificação W3C de Device Orientation and Motion manda não disparar `devicemotion` quando o documento não está visível. O Wake Lock é liberado quando a página fica oculta,\[22\]\[23\] e os timers são estrangulados em abas ocultas.\[9\] Ou seja, a tela precisa ficar ligada nos dois modos. Uma tela preta (ótima em OLED) com "segure para parar" é o meio-termo certo.

## Details

### 1. Viabilidade no navegador mobile

**Requisitos de plataforma**
- **HTTPS é obrigatório.** O próprio Jumpy alerta que o iOS Safari só libera a câmera por HTTPS.\[24\] Em desenvolvimento, `localhost` funciona no desktop. Para testar no iPhone, o caminho mais simples é fazer deploy (Vercel) ou usar um túnel HTTPS.\[24\]
- **No iOS, todos os navegadores usam WebKit** (fora da UE e do Japão). Chrome no iPhone se comporta como Safari para câmera e autoplay.\[25\]
- **Trocar de câmera no iOS** encerra a captura anterior.\[25\] Peça a câmera certa (`facingMode: "user"` para você ver o cronômetro) já na primeira chamada.

**Opções de detecção, da mais pesada para a mais leve**

| Abordagem | Download | Custo de CPU/GPU | Robustez para "pulando vs. parado" | Observação |
|---|---|---|---|---|
| MediaPipe Pose Full/Heavy | 9,4 MB / ~29 MB + WASM | Alto; ≈11–12 fps no Pixel 5 via web | Boa, mas sobra precisão | Desnecessário para esse caso |
| MediaPipe Pose Lite | ~5,5 MB + WASM | Médio | Boa (hips/ombros normalizados pelo torso) | Usado pelo Jumpy e pelo app Android zhangyong3 |
| MoveNet Lightning (TF.js) | ~4,8 MB + TF.js | Médio-baixo; 34 fps Pixel 5, 51 fps iPhone 12 | Boa | Mais rápido que BlazePose na web Android |
| **Diferença de quadros 64×48 + periodicidade** | **~0 (algumas KB de JS)** | **Muito baixo** | **Boa com câmera fixa e só você em cena** | **Recomendado como padrão** |

**Por que a diferença de quadros basta.** Desenhe o vídeo num canvas minúsculo, de 64×48 como no exemplo da Roboflow ou 160×90 como no exemplo do DEV.\[26\]\[27\] Compare a luminância com o quadro anterior e calcule o **centroide vertical dos pixels que mudaram**. A cada pulo esse centroide sobe e desce uma vez, e isso vira um sinal 1D barato de analisar.

O Jumprope-skips faz o mesmo com fluxo óptico denso (mais caro) e trata tremidas da câmera medindo o movimento do fundo. Segundo o próprio autor, ele acertou 51/51 pulos num clipe real de 39 s, enquanto o MediaPipe Pose marcou entre 5 e 60 no mesmo clipe.\[18\] **Ressalva:** é um clipe só, com validação feita pelo autor, num repositório pequeno e aparentemente gerado com ajuda de IA. Trate como indício, não como prova.

O ponto fraco declarado é filmar de longe: o balanço do braço no início da série parece um pulo. A solução é pedir que você ocupe pelo menos metade da altura do quadro.\[18\]

### 2. Como distinguir pular corda de outros movimentos

**Sinal**
- **Câmera leve:** centroide vertical do movimento, normalizado pela altura da "caixa" de movimento.
- **Pose:** média do Y de quadris e ombros, normalizada pelo comprimento do torso. O Jumpy usa os quadris como sinal principal, para que levantar os braços não conte como pulo.\[24\]

**Pipeline de classificação**
1. **Filtro passa-faixa de 0,8–5 Hz**, que elimina deriva e tremor.\[18\] Pode ser um filtro IIR simples de 2ª ordem ou a diferença entre duas médias móveis exponenciais.
2. **Detecção de picos com período refratário.** O Jumpy usa 180 ms, o que dá até ~330 pulos/min. Use um limiar adaptativo (por exemplo, 40% da amplitude mediana dos últimos picos), medido entre o vale e o pico mais recentes e não contra uma linha de base fixa.\[24\]
3. **Teste de periodicidade.** Exija 3 picos seguidos com intervalos entre 0,25 e 0,75 s (≈1,3–4 Hz) e variação pequena entre eles (coeficiente de variação abaixo de ~25%). Caminhar, arrumar a corda ou se abaixar raramente produz isso.
4. **Portão de deriva.** Se o centro do movimento se desloca na horizontal ou a área muda muito, é caminhada ou aproximação, então não conte. O Jumpy e o Jumprope-skips fazem isso.\[18\]\[24\]
5. **Rejeição de câmera mexida.** Se mais de ~60% dos pixels mudam ao mesmo tempo, alguém pegou o celular; ignore esse trecho.\[18\]

**Histerese para o cronômetro.** É ela que evita o timer "piscando":

```
PARADO ──(3 picos periódicos)──► PULANDO   [timer liga, retroativo ao 1º pico]
PULANDO ──(sem pico há > 1,2 s)──► PAUSA_CURTA [timer para, desconta 1,2 s]
PAUSA_CURTA ──(novo pico periódico em < 2,5 s)──► PULANDO [mesma série]
PAUSA_CURTA ──(> 2,5 s)──► PARADO [série encerrada; tropeço/descanso]
```

O limite de 2,5 s é o mesmo que o Jumpy usa para definir "sequência sem pausa".\[24\] **Conte o tempo por timestamps (`performance.now()`), nunca por ticks de `setInterval`.** Assim o tempo retroativo fica exato e sobrevive a quadros perdidos.

**Projetos e produtos existentes para estudar**

- **Web:**
  - **olioli9586/jumpy**: MediaPipe no navegador, wake lock, PWA. Tem `detector.js` com testes sintéticos em Node.\[24\]
  - **aminnj/jumpcount**: picos do Y médio do torso com MediaPipe.\[28\]
  - **Numankhan2013/Jumprope-skips**: fluxo óptico, mais um modo "bolso" com acelerômetro na mesma página.\[18\]
  - **HeHaojie-Agent/rope-vision**: MediaPipe Full/Lite, sobre vídeo gravado.\[29\]
- **Android:** **zhangyong3/rope-jumping-counter** (CameraX + MediaPipe Lite, 2–4 m de distância)\[30\] e **iganramdani/Jumpvex**, que combina ML Kit Pose com áudio da corda batendo a 100 Hz por STFT.\[31\]
- **Python:** **chenwr727/RopeSkippingCounter** (OpenCV + MediaPipe, quadril e ombro).\[32\]

### 3. Estratégias para economizar bateria (por ordem de impacto)

1. **Peça pouca câmera.** Use `width: {ideal: 320}`, `height: {ideal: 240}`, `frameRate: {ideal: 15, max: 15}`; o navegador pode recortar e reduzir se a câmera não tiver esse modo nativo.\[33\] Os dados do estudo da Nexus 6 apontam na mesma direção:
   - A potência cresce com a resolução do preview e com o fps.\[19\]\[34\]
   - A 30 fps, menos de 2% da energia de captura ia para quadros que eram de fato processados.\[19\]
   - Desligar o pós-processamento da câmera e cair para 5 fps reduziu a energia por quadro em ≈27%.\[19\]
   - No navegador não há controle de 3A/ISP, mas resolução e fps você controla.
2. **Processe menos do que captura.** Uma análise a 10–15 Hz está muito acima do necessário para um sinal de até ~4 Hz (o critério de Nyquist pede mais de 8 Hz). Use `requestVideoFrameCallback` e pule quadros quando precisar.
3. **Não mostre o preview grande.** Esconda o `<video>` (1×1 px, ou num canto) e exiba um cronômetro gigante sobre fundo preto. Em OLED, pixels pretos quase não gastam. No estudo de 2013 com o Galaxy S3, a tela era uma parte pequena do total durante a gravação, então o ganho maior vem de câmera e CPU.\[35\]\[36\]\[37\]
4. **CPU quase ociosa.** Diferença de quadros num canvas de 64×48 são ~3 mil pixels por quadro: roda folgado na thread principal com `getContext('2d', { willReadFrequently: true })`.\[26\]
   - **Web Worker + OffscreenCanvas** só compensa se você usar pose. Nesse caso, o delegate GPU do MediaPipe roda num OffscreenCanvas dentro do worker quando há WebGL2, como nos exemplos oficiais.\[38\]
   - **Não faça `getImageData` em resolução cheia.** Num quadro 4K isso copia ~33 MB da GPU para a CPU.\[39\]
5. **Se usar pose:** escolha **MoveNet Lightning ou MediaPipe Lite, `numPoses: 1`, delegate GPU com fallback para CPU**,\[40\] e rode a 10–15 fps. Melhor ainda: **ligue a pose só por alguns segundos para calibrar** (distância, enquadramento) e depois volte à diferença de quadros.
6. **Wake Lock em vez de "toque na tela".** Peça `navigator.wakeLock.request('screen')` ao iniciar. Ouça `visibilitychange` e peça de novo quando a página voltar a ficar visível.\[9\] Avise na UI se o lock for negado, por exemplo em modo de economia.\[22\]
7. **Tela apagada ou segundo plano: não dá.** Câmera, `devicemotion` e timers param ou são estrangulados quando a página fica oculta.\[1\]\[9\] Se a sessão for interrompida, retome a partir do último timestamp salvo em `localStorage`.\[18\]

**Expectativa honesta de consumo.** Não existe medição pública para esse cenário em navegador. Pelos dados nativos acima, câmera ligada com processamento leve deve ficar perto de **1–1,5 W acima do repouso**. Com pose contínua, a extrapolação (não medida) é de algo como **15–40% de bateria a cada 30 min** num celular típico, e o modo Câmera Leve fica bem abaixo disso. Se o número importar, meça no seu aparelho: Xcode Instruments (Energy Log) com Safari Web Inspector no iPhone, ou Battery Historian/Perfetto no Android, registrando fps por 30–60 min.

### 4. Alternativas sem câmera

| Opção | Precisão esperada | Bateria | Complexidade (sua stack) | Limitações |
|---|---|---|---|---|
| **Acelerômetro no bolso (`DeviceMotion`)** | Alta em cadência estável; o SmartJump (IEEE Internet Computing, 2020) teve 96,4% de recall, 97,2% de precisão e F1 de 96,8% num Samsung S6 Edge, com 6 pessoas em 5 cenários | **A melhor** (sensores ≤ ~30 mW; o custo real é a tela) | Baixa | iOS: `requestPermission()` dentro de um toque e por HTTPS; tela ligada; celular quicando no bolso gera ruído |
| **Microfone (batida da corda)** | Boa em piso duro e ambiente quieto | Baixa | Média (Web Audio + detecção de onsets) | Grama, tapete, música e outra pessoa pulando atrapalham; pede permissão de microfone |
| **App nativo (React Native/Expo)** | Igual à web, com mais controle | Melhor (CoreMotion/CameraX e acesso a fps e ISP) | Média-alta | Lojas; `expo-sensors` limita a 200 Hz no Android 12+ sem permissão; no iOS, leitura contínua em segundo plano em geral não é permitida\[41\]\[42\] |
| **Smartwatch** | Varia: relatos de Garmin contando 35–40 em 50 pulos e ~70% num FR965; apps de terceiros (YaoYao, Jump Rope Fit) dizem ser precisos\[43\]\[44\]\[45\]\[46\] | A melhor para o celular | Alta (watchOS/Connect IQ) | Exige o relógio; o pulso mede o giro do braço, não o pulo\[44\] |
| **Manual / botão grande** | 100% (você decide) | Mínima | Mínima | Não é automático |

Fontes de "comparativos" de cordas inteligentes como as páginas "product insights" da Alibaba citam estudos sem referência verificável e foram descartadas.

**Detalhes do modo bolso**
- Use a magnitude de `accelerationIncludingGravity`.\[47\] Cada aterrissagem gera um pico claro bem acima de 1 g.
- Aplique o mesmo passa-faixa, a mesma detecção de picos e a mesma máquina de estados do modo câmera.
- O Jumprope-skips já implementa esse modo. Ele mantém a tela acordada e preta, com "segure para parar", e guarda sessões inacabadas. O próprio autor avisa que só validou em sessões simuladas, ainda não num corpo real.\[18\]

## Recommendations

**Abordagem principal:** um PWA em Next.js, 100% no cliente, com dois detectores que alimentam o mesmo motor de cronômetro.
- **"Câmera Leve"** como padrão, quando o celular fica apoiado a 2–3 m.
- **"Bolso"** como opção de máxima economia.
- **Pose (MoveNet Lightning)** como modo avançado, carregado sob demanda.

### Plano de MVP (≈1–2 semanas)

**Semana 1: motor e modo câmera**
1. Crie uma rota `app/treino/page.tsx` com `'use client'`. Carregue o detector com `dynamic(() => import(...), { ssr: false })`. Adicione um `manifest.json` para "Adicionar à Tela de Início" e faça deploy na Vercel, que já dá HTTPS.
2. Escreva o `JumpEngine` em TypeScript puro, sem React, com testes em Vitest sobre sinais sintéticos:
   - Uma senoide a 2,2 Hz com ruído deve marcar PULANDO.
   - Uma pausa de 3 s deve marcar PARADO.
   - Caminhada (deslocamento horizontal) não deve contar.
3. Implemente o `MotionSource` de câmera:

```ts
const stream = await navigator.mediaDevices.getUserMedia({
  video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 },
           frameRate: { ideal: 15, max: 15 } },
  audio: false,
});
video.setAttribute('playsinline', ''); video.muted = true; video.srcObject = stream;
await video.play();

const W = 64, H = 48;
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
let prev: Uint8Array | null = null;

const onFrame = (now: number) => {
  ctx.drawImage(video, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  const luma = new Uint8Array(W * H);
  let sumY = 0, n = 0;
  for (let i = 0, p = 0; p < luma.length; i += 4, p++) {
    luma[p] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
    if (prev && Math.abs(luma[p] - prev[p]) > 25) { sumY += (p / W) | 0; n++; }
  }
  prev = luma;
  const moving = n / luma.length;
  if (moving > 0.01 && moving < 0.6) engine.push(now, sumY / n / H); // centroide 0..1
  else engine.push(now, null);                                         // sem movimento ou câmera mexida
  video.requestVideoFrameCallback(onFrame);
};
video.requestVideoFrameCallback(onFrame);
```

4. Dentro do `JumpEngine`: passa-faixa, detecção de picos (refratário de 180 ms, limiar adaptativo), teste de periodicidade (3 intervalos entre 0,25 e 0,75 s) e a máquina de estados com histerese de 1,2 s e 2,5 s. Ele emite `onStateChange` e acumula `activeMs` por timestamps.

**Semana 2: UX, economia e segundo modo**
5. Monte a UI: tela preta, cronômetro gigante e um indicador "Pulando / Pausado". Ponha um bipe curto ao mudar de estado (Web Audio), para você não precisar olhar. Peça o Wake Lock e renove em `visibilitychange`.
6. Adicione o modo Bolso: no toque em "Começar", chame `DeviceMotionEvent.requestPermission?.()` e assine `devicemotion`.\[48\] O mesmo `JumpEngine` recebe a magnitude da aceleração. Por cima, um overlay "segure 2 s para parar".
7. Faça a calibração em 5 s: "pule 5 vezes". O app mede amplitude e cadência e ajusta os limiares. Ofereça um slider de sensibilidade, como fazem o Jumpy e os apps da Garmin.\[49\]
8. Persista em `localStorage` ou IndexedDB: sessões, tempo ativo, pulos e séries. Grave checkpoints a cada 5 s.\[18\]
9. **Opcional:** botão "Modo preciso" que carrega MoveNet Lightning sob demanda num Web Worker, com o mesmo `JumpEngine` recebendo o Y do quadril normalizado pelo torso.

**Critérios para dar o MVP como pronto**
- Erro de no máximo ±1 s no tempo ativo numa sessão de 5 min com 3 pausas.
- Nenhum falso "pulando" ao caminhar na frente da câmera.
- Bateria medida no seu aparelho em 20 min: compare Câmera Leve com Bolso.

## Caveats

- **Números de bateria.** Os números citados vêm de aparelhos Android antigos (Nexus 6, Galaxy S2/S3) e de um sistema nativo no iPhone XR. Servem para mostrar tendência e proporção (câmera ≫ sensores), não o consumo absoluto de um iPhone ou Pixel atual. Não encontrei medição de bateria de pose em navegador.
- **Precisão dos projetos abertos.** A maioria se autoavalia com poucos clipes ou dados sintéticos. Os mantenedores do Jumprope-skips e do rope-vision dizem isso explicitamente, e o rope-vision admite que a meta de ≤1 erro a cada 100 pulos ainda não foi validada.\[29\]
- **Dados de FPS.** Os números de FPS na web (Pixel 5, iPhone 12) vêm de benchmarks do TF.js de 2021, repetidos por um fornecedor (PoseTracker).\[50\] Navegadores mais novos tendem a ser mais rápidos.
- **Limites do modo câmera.** Ele supõe câmera fixa e só você se mexendo em cena. Com outras pessoas ou um fundo muito dinâmico, a diferença de quadros piora, e aí o modo pose ou o modo bolso é melhor.
- **Escopo do detector.** Ele detecta **pulos**, não voltas da corda. Pulo duplo por volta conta dobrado, e "double unders" não são identificados.\[18\] Para o seu objetivo (cronômetro de tempo ativo), isso é irrelevante.

## Fontes

1. [Record a walk with the phone's motion sensors, directly in the dashboard · Issue #51 · soroushdty/gaitscope · GitHub](https://github.com/soroushdty/gaitscope/issues/51)
2. [GetUserMedia on iOS: Complete Guide to Safari Compatibility, Fixes, and 2026 Best Practices - Getusermedia on ios complete guide to safari compatibility fixes](https://copyprogramming.com/howto/navigator-mediadevices-getusermedia-not-working-on-ios-12-safari)
3. [JavaScript navigator.mediaDevices.getUserMedia: Complete Guide with Polyfills, Safari Fixes & 2026 Best Practices - Javascript navigatormediadevicesgetusermedia complete guide with polyfills safari fixes](https://copyprogramming.com/howto/how-can-i-fix-navigator-mediadevices-getusermedia-for-safari)
4. [How to Access Rear Facing Camera Using navigator.getUserMedia() for Mobile Video Capture — xjavascript.com](https://www.xjavascript.com/blog/select-the-camera-while-using-navigate-getusermedia/)
5. [HTMLVideoElement API: requestVideoFrameCallback](https://caniuse.com/mdn-api_htmlvideoelement_requestvideoframecallback)
6. [HTMLVideoElement: requestVideoFrameCallback() method - Web APIs](https://monge.univ-eiffel.fr/~forax/MDN/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback.html)
7. [iOS Add to Home Screen](https://openpwa.net/reference/installation/ios-add-to-home-screen/)
8. [PWAs on iOS & iPadOS: Home Screen Web Apps Guide - Progressive Web Apps](https://progressivewebapps.com/platforms/ios-safari/)
9. [Keep the Phone Screen On in Your Web App With Wake Lock](https://connorontheweb.com/screen-wake-lock-web-app)
10. [Media & System APIs: Wake Lock, Clipboard, PiP & More - Progressive Web Apps](https://progressivewebapps.com/capabilities/media-and-system/)
11. [litert-community/MediaPipe-PoseLandmarker-Full · Hugging Face](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Full)
12. [litert-community/MediaPipe-PoseLandmarker-Lite · Hugging Face](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite)
13. [Google's 5.5MB Pose Model Runs at 60fps in the Browser, No Backend — Guibai](https://guibai.dev/a/7677795671028252712/)
14. [MediaPipe Pose Landmarker: Lite vs Full vs Heavy](https://aifitnessapi.com/motion/mediapipe-pose-landmarker-models)
15. [MediaPipe vs MoveNet, Which for Mobile?](https://www.posetracker.com/compare/mediapipe-vs-movenet)
16. [What Is Pose Estimation for a Mobile Fitness App](https://www.posetracker.com/compare/pose-estimation)
17. [v1.1: live pose tracking (form feedback on device) · Issue #947 · shubham-bansal-jswone/plates-and-bars · GitHub](https://github.com/shubham-bansal-jswone/plates-and-bars/issues/947)
18. [GitHub - Numankhan2013/Jumprope-skips](https://github.com/Numankhan2013/Jumprope-skips)
19. <https://arxiv.org/pdf/2011.13075>
20. [(PDF) Energy Consumption Anatomy of Live Video Streaming from a Smartphone](https://www.researchgate.net/publication/267394699_Energy_Consumption_Anatomy_of_Live_Video_Streaming_from_a_Smartphone)
21. [(PDF) How Is Energy Consumed in Smartphone Deep Learning Apps? Executing Locally vs. Remotely](https://www.researchgate.net/publication/339556513_How_Is_Energy_Consumed_in_Smartphone_Deep_Learning_Apps_Executing_Locally_vs_Remotely)
22. [Recording stops when the screen locks: ways to keep it going · Issue #86 · soroushdty/gaitscope · GitHub](https://github.com/soroushdty/gaitscope/issues/86)
23. [Screen Wake Lock support](https://openpwa.net/compatibility/wake-lock/)
24. [GitHub - olioli9586/jumpy: Camera jump rope counter — on-device MediaPipe pose tracking, no wearables. Live: https://jumpy-swart.vercel.app · GitHub](https://github.com/olioli9586/jumpy)
25. [Video SDK on iOS Safari: Why the Camera Goes Black Without an Error](https://www.samvyo.com/blog/video-sdk-on-ios-safari-why-the-camera-goes-black-without-an-error)
26. [Motion Detection with Computer Vision](https://blog.roboflow.com/motion-detection-computer-vision/)
27. [Why I Built a Browser-Based Image Tool That Never Uploads Your Photos - DEV Community](https://dev.to/ashhan8904/why-i-built-a-browser-based-image-tool-that-never-uploads-your-photos-2fo9)
28. [GitHub - aminnj/jumpcount](https://github.com/aminnj/jumpcount)
29. [GitHub - HeHaojie-Agent/rope-vision-standalone-20261024: Open-source, browser-local jump-rope video counter. No GPT or OpenAI service dependency. · GitHub](https://github.com/HeHaojie-Agent/rope-vision-standalone-20261024)
30. [GitHub - zhangyong3/rope-jumping-counter · GitHub](https://github.com/zhangyong3/rope-jumping-counter)
31. [GitHub - iganramdani/Jumpvex: ⚡ Jumpvex — 🎯 99% Accuracy & ⚡ 99% Lightweight](https://github.com/iganramdani/Jumpvex)
32. [GitHub - chenwr727/RopeSkippingCounter: Rope skipping real-time counting](https://github.com/chenwr727/RopeSkippingCounter)
33. [MediaDevices: getUserMedia() method - Web APIs](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
34. [Energy Drain of the Object Detection Processing Pipeline for Mobile Devices: Analysis and Implications](https://par.nsf.gov/servlets/purl/10342193)
35. [How is Energy Consumed in Smartphone Display Applications?](https://hotmobile.org/2013/papers/full/17.pdf)
36. [. . Latest updates: hps://dl.acm.org/doi/10.1145/2444776.2444781 . .](https://dl.acm.org/doi/pdf/10.1145/2444776.2444781)
37. [Understanding and Reducing Smartphone Energy Consumption Aaron Carroll](https://trustworthy.systems/publications/papers/Carroll:phd.pdf)
38. [Run the camera models in a Web Worker (step 6) by corkovicjovan · Pull Request #88 · corkovicjovan/camera-game · GitHub](https://github.com/corkovicjovan/camera-game/pull/88)
39. [4 WebCodecs & Canvas Bugs Building a Frame-Accurate Video Extractor - DEV Community](https://dev.to/gabriellaandrews/4-webcodecs-canvas-bugs-building-a-frame-accurate-video-extractor-ea4)
40. [mediapipe-usage - Claude Code AI Agent Skill](https://skills.lc/majiayu000/claude-skill-registry-data/majiayu000-claude-skill-registry-data-ai-ml-mediapipe-usage-skill-md)
41. [Accelerometer in Mobile Apps: A Practical Guide — Newly](https://newly.app/sensors/accelerometer-mobile-apps)
42. [expo/packages/expo-sensors at d1e089cd0a80a7e86d71690c0a920264eb08b72e · expo/expo · GitHub](https://github.com/expo/expo/tree/HEAD/packages/expo-sensors)
43. [Jump Rope very inaccurate - Epix (Gen 2) Series - Wearables - Garmin Forums](https://forums.garmin.com/outdoor-recreation/outdoor-recreation/f/epix-2/314566/jump-rope-very-inaccurate)
44. [Jump rope - counting jumps and pulse - Forerunner 945 - Running/Multisport - Garmin Forums](https://forums.garmin.com/sports-fitness/running-multisport/f/forerunner-945/415996/jump-rope---counting-jumps-and-pulse)
45. [Jump Rope Fit](https://apps.apple.com/kz/app/jump-rope-fit/id1489454593)
46. [YaoYao - Jump Rope](https://apps.apple.com/app/id1179393901)
47. [Window: devicemotion event - Web APIs](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicemotion_event)
48. [Detecting device orientation - Web APIs](https://developer.mozilla.org/en-US/docs/Web/API/Device_orientation_events/Detecting_device_orientation)
49. [Jump Rope](https://apps.garmin.com/en-US/apps/5f55a109-168c-4b6d-8556-637c1e2f6be5)
50. [The Best Human Pose Estimation Model in 2026? For Real-Time on Mobile, the List Is Shorter Than You Think](https://medium.com/@fabrice_77308/the-best-human-pose-estimation-model-in-2026-db7f7cfe6dab)
