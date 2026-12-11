import fs from 'node:fs/promises';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const W = 1024;
const H = 1280;
const ROOT = path.resolve(process.cwd(), 'avatars');

function svgDoc(inner, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${defs}</defs>
  ${inner}
</svg>`;
}

function renderPng(svg) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: W },
    background: 'rgba(0,0,0,0)',
  });
  return resvg.render().asPng();
}

const DEFAULT_ANIM = {
  enabled: true,
  speed: 1.0,
  breathingAmp: 1.0,
  headTurnRange: 1.0,
  eyeTrackRange: 1.0,
  blinkRate: 1.0,
  hairPhysicsAmp: 1.0,
  mouseFollow: true,
  autoBlink: true,
  lipSyncGain: 1.4,
  lipSyncMode: 'off',
};

function makeLayer(overrides) {
  return {
    visible: true,
    opacity: 1,
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    depth: 0.5,
    attachTo: 'head',
    meshSegmentsX: 14,
    meshSegmentsY: 14,
    physics: {
      enabled: false,
      stiffness: 110,
      damping: 10,
      gravity: 0.3,
      swayAmp: 1.0,
      windScale: 0.6,
      bendPower: 1.8,
      anchorMode: 'top',
    },
    ...overrides,
  };
}

// ============================================================================
// CHARACTER 1: SinGular Nova (22-layer Standard Full-Split Reference)
// ============================================================================
const NOVA_DEFS = `
  <linearGradient id="novaHairMain" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#E4E9FF"/>
    <stop offset="45%" stop-color="#B9C4F0"/>
    <stop offset="100%" stop-color="#7B84C4"/>
  </linearGradient>
  <linearGradient id="novaHairShadow" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#6971B0"/>
    <stop offset="100%" stop-color="#43487E"/>
  </linearGradient>
  <linearGradient id="novaHairCyan" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#67E8F9" stop-opacity="0.85"/>
    <stop offset="100%" stop-color="#22D3EE" stop-opacity="0.25"/>
  </linearGradient>
  <linearGradient id="novaSkin" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#FFF5EE"/>
    <stop offset="80%" stop-color="#FFE6D8"/>
    <stop offset="100%" stop-color="#F7CBB9"/>
  </linearGradient>
  <linearGradient id="novaJacket" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#252C42"/>
    <stop offset="55%" stop-color="#171C2B"/>
    <stop offset="100%" stop-color="#0E121D"/>
  </linearGradient>
  <linearGradient id="novaShirt" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#F8FAFC"/>
    <stop offset="100%" stop-color="#CBD5E1"/>
  </linearGradient>
  <radialGradient id="novaIris" cx="50%" cy="42%" r="54%">
    <stop offset="0%" stop-color="#0B1B3A"/>
    <stop offset="35%" stop-color="#0284C7"/>
    <stop offset="72%" stop-color="#22D3EE"/>
    <stop offset="100%" stop-color="#A5F3FC"/>
  </radialGradient>
  <radialGradient id="novaBlush" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FB7185" stop-opacity="0.62"/>
    <stop offset="55%" stop-color="#FDA4AF" stop-opacity="0.28"/>
    <stop offset="100%" stop-color="#FDA4AF" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="novaGem" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#A5F3FC"/>
    <stop offset="50%" stop-color="#22D3EE"/>
    <stop offset="100%" stop-color="#0284C7"/>
  </linearGradient>
`;

const novaParts = {
  '01_hair_back.png': svgDoc(`
    <!-- Back silhouette hair -->
    <path d="M 310 340 C 235 450, 215 730, 250 1050 C 295 1005, 325 935, 355 880 C 375 965, 425 1030, 512 1050 C 599 1030, 649 965, 669 880 C 699 935, 729 1005, 774 1050 C 809 730, 789 450, 714 340 C 650 220, 374 220, 310 340 Z"
          fill="url(#novaHairShadow)" stroke="#292D54" stroke-width="4" stroke-linejoin="round"/>
    <!-- Subtle inner back strands -->
    <path d="M 335 410 C 295 620, 290 800, 322 930 C 350 850, 375 760, 395 660 Z" fill="#525894" opacity="0.7"/>
    <path d="M 689 410 C 729 620, 734 800, 702 930 C 674 850, 649 760, 629 660 Z" fill="#525894" opacity="0.7"/>
  `, NOVA_DEFS),

  '02_body.png': svgDoc(`
    <!-- White inner shirt & collar -->
    <path d="M 412 720 L 612 720 L 642 985 L 382 985 Z" fill="url(#novaShirt)" stroke="#334155" stroke-width="3.5"/>
    <!-- Tie / Cyber Ribbon -->
    <polygon points="512,770 486,812 512,854 538,812" fill="url(#novaGem)" stroke="#0F172A" stroke-width="3"/>
    <polygon points="512,848 492,980 512,1010 532,980" fill="#1E293B" stroke="#0F172A" stroke-width="3"/>
    <!-- Collar flaps -->
    <polygon points="435,720 512,785 462,812 414,752" fill="#FFFFFF" stroke="#334155" stroke-width="3"/>
    <polygon points="589,720 512,785 562,812 610,752" fill="#FFFFFF" stroke="#334155" stroke-width="3"/>
    <!-- Tech Jacket Torso -->
    <path d="M 350 755 C 385 730, 425 722, 445 725 L 480 945 L 478 1220 L 325 1220 L 326 885 C 328 815, 336 770, 350 755 Z"
          fill="url(#novaJacket)" stroke="#0B0F19" stroke-width="4" stroke-linejoin="round"/>
    <path d="M 674 755 C 639 730, 599 722, 579 725 L 544 945 L 546 1220 L 699 1220 L 698 885 C 696 815, 688 770, 674 755 Z"
          fill="url(#novaJacket)" stroke="#0B0F19" stroke-width="4" stroke-linejoin="round"/>
    <!-- Jacket lower skirt/belt -->
    <path d="M 326 1015 L 698 1015 L 705 1220 L 319 1220 Z" fill="#131826" stroke="#0B0F19" stroke-width="4"/>
    <rect x="330" y="998" width="364" height="26" rx="6" fill="#1E293B" stroke="#0B0F19" stroke-width="3"/>
    <polygon points="512,994 532,1011 512,1028 492,1011" fill="#22D3EE" stroke="#0B0F19" stroke-width="2.5"/>
    <!-- Cyan tech trim lines -->
    <path d="M 442 742 L 476 938" stroke="#22D3EE" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
    <path d="M 582 742 L 548 938" stroke="#22D3EE" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
    <!-- SinGular diamond badge -->
    <polygon points="402,835 418,851 402,867 386,851" fill="#22D3EE" stroke="#A5F3FC" stroke-width="2"/>
  `, NOVA_DEFS),

  '03_arm_l.png': svgDoc(`
    <path d="M 352 762 C 308 785, 276 890, 268 1030 C 266 1075, 294 1110, 322 1105 C 344 1100, 355 1050, 352 985 C 350 925, 358 845, 368 790 Z"
          fill="url(#novaJacket)" stroke="#0B0F19" stroke-width="4" stroke-linejoin="round"/>
    <!-- Cuff & hand -->
    <rect x="272" y="1038" width="66" height="22" rx="6" fill="#1E293B" stroke="#22D3EE" stroke-width="2.5"/>
    <path d="M 282 1060 C 278 1100, 288 1138, 308 1140 C 328 1142, 336 1105, 332 1060 Z"
          fill="url(#novaSkin)" stroke="#C68B77" stroke-width="3"/>
  `, NOVA_DEFS),

  '04_arm_r.png': svgDoc(`
    <path d="M 672 762 C 716 785, 748 890, 756 1030 C 758 1075, 730 1110, 702 1105 C 680 1100, 669 1050, 672 985 C 674 925, 666 845, 656 790 Z"
          fill="url(#novaJacket)" stroke="#0B0F19" stroke-width="4" stroke-linejoin="round"/>
    <rect x="686" y="1038" width="66" height="22" rx="6" fill="#1E293B" stroke="#22D3EE" stroke-width="2.5"/>
    <path d="M 692 1060 C 688 1105, 696 1142, 716 1140 C 736 1138, 746 1100, 742 1060 Z"
          fill="url(#novaSkin)" stroke="#C68B77" stroke-width="3"/>
  `, NOVA_DEFS),

  '05_neck.png': svgDoc(`
    <path d="M 466 615 L 558 615 L 566 748 C 534 768, 490 768, 458 748 Z"
          fill="url(#novaSkin)" stroke="#C68B77" stroke-width="3.2"/>
    <!-- Chin shadow -->
    <path d="M 468 620 C 495 662, 529 662, 556 620 L 558 655 C 528 682, 496 682, 466 655 Z"
          fill="#E7A796" opacity="0.55"/>
    <!-- Cyber choker -->
    <path d="M 463 685 Q 512 700 561 685 L 562 704 Q 512 718 462 704 Z" fill="#1E293B" stroke="#0F172A" stroke-width="2.5"/>
    <circle cx="512" cy="703" r="7" fill="#22D3EE" stroke="#A5F3FC" stroke-width="2"/>
  `, NOVA_DEFS),

  '06_head.png': svgDoc(`
    <!-- Ears -->
    <path d="M 342 475 C 314 475, 312 535, 342 548 Z" fill="url(#novaSkin)" stroke="#C68B77" stroke-width="3"/>
    <path d="M 682 475 C 710 475, 712 535, 682 548 Z" fill="url(#novaSkin)" stroke="#C68B77" stroke-width="3"/>
    <!-- Anime Face Silhouette -->
    <path d="M 344 415 C 344 275, 680 275, 680 415 C 680 518, 650 582, 594 624 C 556 652, 532 662, 512 662 C 492 662, 468 652, 430 624 C 374 582, 344 518, 344 415 Z"
          fill="url(#novaSkin)" stroke="#B87A6A" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Subtle nose dot & shadow -->
    <path d="M 510 532 L 506 544 L 513 546" fill="none" stroke="#C98A79" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  `, NOVA_DEFS),

  '07_blush.png': svgDoc(`
    <ellipse cx="404" cy="542" rx="44" ry="20" fill="url(#novaBlush)"/>
    <ellipse cx="620" cy="542" rx="44" ry="20" fill="url(#novaBlush)"/>
    <line x1="392" y1="538" x2="386" y2="548" stroke="#FB7185" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>
    <line x1="406" y1="538" x2="400" y2="548" stroke="#FB7185" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>
    <line x1="616" y1="538" x2="610" y2="548" stroke="#FB7185" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>
    <line x1="630" y1="538" x2="624" y2="548" stroke="#FB7185" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>
  `, NOVA_DEFS),

  '08_eye_white_l.png': svgDoc(`
    <path d="M 382 486 C 396 456, 444 456, 462 484 C 456 516, 400 520, 382 486 Z" fill="#FFFFFF"/>
    <path d="M 382 486 C 396 456, 444 456, 462 484 L 460 492 C 440 470, 398 470, 384 492 Z" fill="#CBD5E1" opacity="0.55"/>
  `, NOVA_DEFS),

  '09_eye_white_r.png': svgDoc(`
    <path d="M 562 484 C 580 456, 628 456, 642 486 C 624 520, 568 516, 562 484 Z" fill="#FFFFFF"/>
    <path d="M 562 484 C 580 456, 628 456, 642 486 L 640 492 C 626 470, 584 470, 564 492 Z" fill="#CBD5E1" opacity="0.55"/>
  `, NOVA_DEFS),

  '10_iris_l.png': svgDoc(`
    <ellipse cx="424" cy="486" rx="23" ry="27" fill="url(#novaIris)" stroke="#082F49" stroke-width="2.5"/>
    <ellipse cx="424" cy="487" rx="10" ry="13" fill="#09152E"/>
    <circle cx="415" cy="474" r="6.5" fill="#FFFFFF"/>
    <circle cx="433" cy="496" r="3.2" fill="#E0F2FE"/>
    <path d="M 412 503 Q 424 510 436 503" fill="none" stroke="#BAE6FD" stroke-width="2.4" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '11_iris_r.png': svgDoc(`
    <ellipse cx="600" cy="486" rx="23" ry="27" fill="url(#novaIris)" stroke="#082F49" stroke-width="2.5"/>
    <ellipse cx="600" cy="487" rx="10" ry="13" fill="#09152E"/>
    <circle cx="591" cy="474" r="6.5" fill="#FFFFFF"/>
    <circle cx="609" cy="496" r="3.2" fill="#E0F2FE"/>
    <path d="M 588 503 Q 600 510 612 503" fill="none" stroke="#BAE6FD" stroke-width="2.4" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '12_eyelid_l.png': svgDoc(`
    <path d="M 374 484 C 392 446, 446 448, 466 480" fill="none" stroke="#1E1B3A" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M 372 480 L 364 470" stroke="#1E1B3A" stroke-width="4" stroke-linecap="round"/>
    <path d="M 398 515 Q 426 520 452 511" fill="none" stroke="#8C6258" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M 392 444 Q 424 432 454 446" fill="none" stroke="#B87A6A" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
  `, NOVA_DEFS),

  '13_eyelid_r.png': svgDoc(`
    <path d="M 558 480 C 578 448, 632 446, 650 484" fill="none" stroke="#1E1B3A" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M 652 480 L 660 470" stroke="#1E1B3A" stroke-width="4" stroke-linecap="round"/>
    <path d="M 572 511 Q 598 520 626 515" fill="none" stroke="#8C6258" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M 570 446 Q 600 432 632 444" fill="none" stroke="#B87A6A" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
  `, NOVA_DEFS),

  '14_eye_closed_l.png': svgDoc(`
    <path d="M 378 492 Q 422 508 464 490" fill="none" stroke="#1E1B3A" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M 378 492 L 368 486" stroke="#1E1B3A" stroke-width="3.5" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '15_eye_closed_r.png': svgDoc(`
    <path d="M 560 490 Q 602 508 646 492" fill="none" stroke="#1E1B3A" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M 646 492 L 656 486" stroke="#1E1B3A" stroke-width="3.5" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '16_brow_l.png': svgDoc(`
    <path d="M 380 432 Q 420 416 462 428" fill="none" stroke="#4D538C" stroke-width="5.2" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '17_brow_r.png': svgDoc(`
    <path d="M 562 428 Q 604 416 644 432" fill="none" stroke="#4D538C" stroke-width="5.2" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '18_mouth_closed.png': svgDoc(`
    <path d="M 490 590 Q 512 597 534 590" fill="none" stroke="#A65E57" stroke-width="3.5" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '19_mouth_smile.png': svgDoc(`
    <path d="M 484 586 Q 512 608 540 586" fill="none" stroke="#A65E57" stroke-width="3.8" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '20_mouth_open.png': svgDoc(`
    <path d="M 488 584 Q 512 588 536 584 C 538 614, 526 626, 512 626 C 498 626, 486 614, 488 584 Z"
          fill="#9F3B4A" stroke="#8C4A47" stroke-width="3"/>
    <path d="M 496 610 Q 512 602 528 610 C 524 621, 500 621, 496 610 Z" fill="#FB7185"/>
    <path d="M 492 586 Q 512 590 532 586 L 530 593 Q 512 596 494 593 Z" fill="#FFFFFF"/>
  `, NOVA_DEFS),

  '21_mouth_surprised.png': svgDoc(`
    <ellipse cx="512" cy="596" rx="14" ry="17" fill="#9F3B4A" stroke="#8C4A47" stroke-width="3"/>
    <ellipse cx="512" cy="604" rx="8" ry="6" fill="#FB7185"/>
  `, NOVA_DEFS),

  '22_earring_l.png': svgDoc(`
    <circle cx="332" cy="542" r="5" fill="#A5F3FC" stroke="#0E7490" stroke-width="2"/>
    <line x1="332" y1="547" x2="332" y2="564" stroke="#67E8F9" stroke-width="2.5"/>
    <polygon points="332,562 344,584 332,608 320,584" fill="url(#novaGem)" stroke="#A5F3FC" stroke-width="2"/>
  `, NOVA_DEFS),

  '23_earring_r.png': svgDoc(`
    <circle cx="692" cy="542" r="5" fill="#A5F3FC" stroke="#0E7490" stroke-width="2"/>
    <line x1="692" y1="547" x2="692" y2="564" stroke="#67E8F9" stroke-width="2.5"/>
    <polygon points="692,562 704,584 692,608 680,584" fill="url(#novaGem)" stroke="#A5F3FC" stroke-width="2"/>
  `, NOVA_DEFS),

  '24_hair_side_l.png': svgDoc(`
    <path d="M 358 340 C 318 430, 300 570, 326 735 C 344 705, 355 660, 360 615 C 362 675, 376 745, 396 785 C 402 680, 386 555, 382 415 Z"
          fill="url(#novaHairMain)" stroke="#383D73" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M 340 475 C 330 560, 332 630, 344 685" fill="none" stroke="url(#novaHairCyan)" stroke-width="6" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '25_hair_side_r.png': svgDoc(`
    <path d="M 666 340 C 706 430, 724 570, 698 735 C 680 705, 669 660, 664 615 C 662 675, 648 745, 628 785 C 622 680, 638 555, 642 415 Z"
          fill="url(#novaHairMain)" stroke="#383D73" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M 684 475 C 694 560, 692 630, 680 685" fill="none" stroke="url(#novaHairCyan)" stroke-width="6" stroke-linecap="round"/>
  `, NOVA_DEFS),

  '26_hair_front.png': svgDoc(`
    <!-- Crown & Ahoge -->
    <path d="M 510 236 C 500 185, 535 162, 560 176 C 538 190, 526 210, 526 238 Z"
          fill="url(#novaHairMain)" stroke="#383D73" stroke-width="3.2" stroke-linejoin="round"/>
    <!-- Main Bangs -->
    <path d="M 332 420 C 332 255, 430 218, 512 218 C 594 218, 692 255, 692 420 C 668 380, 645 362, 628 455 C 614 410, 594 378, 574 446 C 556 410, 538 360, 524 468 C 505 422, 488 375, 466 456 C 448 395, 422 372, 396 452 C 378 390, 354 385, 332 420 Z"
          fill="url(#novaHairMain)" stroke="#383D73" stroke-width="3.8" stroke-linejoin="round"/>
    <!-- Anime hair sheen highlight -->
    <path d="M 392 322 Q 445 298 486 318 Q 528 302 586 318 Q 618 308 638 326"
          fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" opacity="0.55"/>
    <!-- Cyan tech hairpin -->
    <rect x="606" y="346" width="44" height="10" rx="5" transform="rotate(-18 628 351)" fill="#1E293B" stroke="#22D3EE" stroke-width="2.5"/>
    <circle cx="645" cy="345" r="4" fill="#A5F3FC"/>
  `, NOVA_DEFS),
};

const NOVA_PROJECT = {
  id: 'singular-nova',
  name: 'SinGular Nova (标准精细分层)',
  description: '26 图层标准 Live2D 风格拆分层级：独立眼白、瞳孔追视、闭眼切换、多口型与双侧发/耳饰物理摆动。',
  version: 1,
  canvasWidth: W,
  canvasHeight: H,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  animation: DEFAULT_ANIM,
  layers: [
    makeLayer({ id: 'hair_back', name: '后发 Hair Back', filename: '01_hair_back.png', role: 'hair_back', zIndex: 10, depth: 0.15, attachTo: 'head', meshSegmentsX: 16, meshSegmentsY: 20, physics: { enabled: true, stiffness: 80, damping: 8.5, gravity: 0.35, swayAmp: 1.25, windScale: 0.85, bendPower: 1.9, anchorMode: 'top' } }),
    makeLayer({ id: 'body', name: '身体 Body', filename: '02_body.png', role: 'body', zIndex: 20, depth: 0.25, attachTo: 'body', meshSegmentsX: 12, meshSegmentsY: 16 }),
    makeLayer({ id: 'arm_l', name: '左臂 Arm L', filename: '03_arm_l.png', role: 'arm_l', zIndex: 22, depth: 0.28, attachTo: 'body' }),
    makeLayer({ id: 'arm_r', name: '右臂 Arm R', filename: '04_arm_r.png', role: 'arm_r', zIndex: 24, depth: 0.28, attachTo: 'body' }),
    makeLayer({ id: 'neck', name: '脖子 Neck', filename: '05_neck.png', role: 'neck', zIndex: 30, depth: 0.35, attachTo: 'body' }),
    makeLayer({ id: 'head', name: '脸部 Head', filename: '06_head.png', role: 'head', zIndex: 40, depth: 0.55, attachTo: 'head', meshSegmentsX: 14, meshSegmentsY: 14 }),
    makeLayer({ id: 'blush', name: '腮红 Blush', filename: '07_blush.png', role: 'blush', zIndex: 42, depth: 0.62, attachTo: 'head' }),
    makeLayer({ id: 'eye_white_l', name: '左眼白 Sclera L', filename: '08_eye_white_l.png', role: 'eye_white_l', zIndex: 44, depth: 0.65, attachTo: 'head' }),
    makeLayer({ id: 'eye_white_r', name: '右眼白 Sclera R', filename: '09_eye_white_r.png', role: 'eye_white_r', zIndex: 45, depth: 0.65, attachTo: 'head' }),
    makeLayer({ id: 'iris_l', name: '左瞳孔 Iris L', filename: '10_iris_l.png', role: 'iris_l', zIndex: 46, depth: 0.66, attachTo: 'head' }),
    makeLayer({ id: 'iris_r', name: '右瞳孔 Iris R', filename: '11_iris_r.png', role: 'iris_r', zIndex: 47, depth: 0.66, attachTo: 'head' }),
    makeLayer({ id: 'eyelid_l', name: '左眼睑 Eyelid L', filename: '12_eyelid_l.png', role: 'eyelid_l', zIndex: 48, depth: 0.68, attachTo: 'head' }),
    makeLayer({ id: 'eyelid_r', name: '右眼睑 Eyelid R', filename: '13_eyelid_r.png', role: 'eyelid_r', zIndex: 49, depth: 0.68, attachTo: 'head' }),
    makeLayer({ id: 'eye_closed_l', name: '左闭眼 Closed L', filename: '14_eye_closed_l.png', role: 'eye_closed_l', zIndex: 50, depth: 0.68, attachTo: 'head' }),
    makeLayer({ id: 'eye_closed_r', name: '右闭眼 Closed R', filename: '15_eye_closed_r.png', role: 'eye_closed_r', zIndex: 51, depth: 0.68, attachTo: 'head' }),
    makeLayer({ id: 'brow_l', name: '左眉 Brow L', filename: '16_brow_l.png', role: 'brow_l', zIndex: 54, depth: 0.72, attachTo: 'head' }),
    makeLayer({ id: 'brow_r', name: '右眉 Brow R', filename: '17_brow_r.png', role: 'brow_r', zIndex: 55, depth: 0.72, attachTo: 'head' }),
    makeLayer({ id: 'mouth_closed', name: '闭嘴 Mouth Closed', filename: '18_mouth_closed.png', role: 'mouth_closed', zIndex: 56, depth: 0.7, attachTo: 'head' }),
    makeLayer({ id: 'mouth_smile', name: '微笑 Mouth Smile', filename: '19_mouth_smile.png', role: 'mouth_smile', zIndex: 57, depth: 0.7, attachTo: 'head' }),
    makeLayer({ id: 'mouth_open', name: '张嘴 Mouth Open', filename: '20_mouth_open.png', role: 'mouth_open', zIndex: 58, depth: 0.7, attachTo: 'head' }),
    makeLayer({ id: 'mouth_surprised', name: '惊讶嘴 Surprised', filename: '21_mouth_surprised.png', role: 'mouth_surprised', zIndex: 59, depth: 0.7, attachTo: 'head' }),
    makeLayer({ id: 'earring_l', name: '左耳饰 Earring L', filename: '22_earring_l.png', role: 'earring_l', zIndex: 62, depth: 0.74, attachTo: 'head', meshSegmentsX: 8, meshSegmentsY: 12, physics: { enabled: true, stiffness: 145, damping: 7.5, gravity: 0.45, swayAmp: 1.5, windScale: 0.9, bendPower: 1.6, anchorMode: 'top' } }),
    makeLayer({ id: 'earring_r', name: '右耳饰 Earring R', filename: '23_earring_r.png', role: 'earring_r', zIndex: 63, depth: 0.74, attachTo: 'head', meshSegmentsX: 8, meshSegmentsY: 12, physics: { enabled: true, stiffness: 145, damping: 7.5, gravity: 0.45, swayAmp: 1.5, windScale: 0.9, bendPower: 1.6, anchorMode: 'top' } }),
    makeLayer({ id: 'hair_side_l', name: '左侧发 Side Hair L', filename: '24_hair_side_l.png', role: 'hair_side_l', zIndex: 70, depth: 0.82, attachTo: 'head', meshSegmentsX: 10, meshSegmentsY: 18, physics: { enabled: true, stiffness: 95, damping: 9.0, gravity: 0.35, swayAmp: 1.2, windScale: 0.75, bendPower: 1.85, anchorMode: 'top' } }),
    makeLayer({ id: 'hair_side_r', name: '右侧发 Side Hair R', filename: '25_hair_side_r.png', role: 'hair_side_r', zIndex: 71, depth: 0.82, attachTo: 'head', meshSegmentsX: 10, meshSegmentsY: 18, physics: { enabled: true, stiffness: 95, damping: 9.0, gravity: 0.35, swayAmp: 1.2, windScale: 0.75, bendPower: 1.85, anchorMode: 'top' } }),
    makeLayer({ id: 'hair_front', name: '前发/刘海 Front Hair', filename: '26_hair_front.png', role: 'hair_front', zIndex: 80, depth: 0.92, attachTo: 'head', meshSegmentsX: 14, meshSegmentsY: 14, physics: { enabled: true, stiffness: 125, damping: 11.0, gravity: 0.2, swayAmp: 0.75, windScale: 0.5, bendPower: 1.7, anchorMode: 'top' } }),
  ],
};

// ============================================================================
// CHARACTER 2: SinGular Echo (6-Layer Minimal Quick-Split Reference)
// ============================================================================
const ECHO_DEFS = `
  <linearGradient id="echoHair" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#A7F3D0"/>
    <stop offset="55%" stop-color="#34D399"/>
    <stop offset="100%" stop-color="#059669"/>
  </linearGradient>
  <linearGradient id="echoHoodie" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#1E293B"/>
    <stop offset="100%" stop-color="#0F172A"/>
  </linearGradient>
  <linearGradient id="echoSkin" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#FFF7F2"/>
    <stop offset="100%" stop-color="#FCE0D2"/>
  </linearGradient>
`;

const echoParts = {
  '01_body.png': svgDoc(`
    <path d="M 330 740 C 390 705, 634 705, 694 740 L 735 1210 L 289 1210 Z"
          fill="url(#echoHoodie)" stroke="#090D16" stroke-width="4" stroke-linejoin="round"/>
    <!-- Mint hoodie collar & drawstrings -->
    <path d="M 420 715 Q 512 790 604 715 L 620 756 Q 512 835 404 756 Z" fill="#111827" stroke="#34D399" stroke-width="3"/>
    <line x1="470" y1="775" x2="462" y2="900" stroke="#6EE7B7" stroke-width="5" stroke-linecap="round"/>
    <line x1="554" y1="775" x2="562" y2="900" stroke="#6EE7B7" stroke-width="5" stroke-linecap="round"/>
    <circle cx="512" cy="870" r="18" fill="#0F172A" stroke="#34D399" stroke-width="3.5"/>
    <polygon points="512,858 522,870 512,882 502,870" fill="#34D399"/>
  `, ECHO_DEFS),

  '02_head.png': svgDoc(`
    <path d="M 468 625 L 556 625 L 564 740 L 460 740 Z" fill="url(#echoSkin)" stroke="#C68B77" stroke-width="3"/>
    <path d="M 352 425 C 352 285, 672 285, 672 425 C 672 525, 642 588, 590 626 C 554 652, 530 660, 512 660 C 494 660, 470 652, 434 626 C 382 588, 352 525, 352 425 Z"
          fill="url(#echoSkin)" stroke="#B87A6A" stroke-width="3.5"/>
    <ellipse cx="404" cy="540" rx="34" ry="15" fill="#FB7185" opacity="0.35"/>
    <ellipse cx="620" cy="540" rx="34" ry="15" fill="#FB7185" opacity="0.35"/>
    <path d="M 510 532 L 507 542 L 513 544" fill="none" stroke="#C98A79" stroke-width="2.5" stroke-linecap="round"/>
  `, ECHO_DEFS),

  '03_eyes.png': svgDoc(`
    <!-- Combined Eyes for Progressive Rigging Demo -->
    <g>
      <path d="M 384 488 C 400 456, 444 456, 460 488 C 446 518, 398 518, 384 488 Z" fill="#FFFFFF"/>
      <ellipse cx="423" cy="488" rx="20" ry="24" fill="#059669" stroke="#064E3B" stroke-width="2.5"/>
      <circle cx="423" cy="489" r="9" fill="#022C22"/>
      <circle cx="415" cy="477" r="6" fill="#FFFFFF"/>
      <circle cx="430" cy="498" r="3" fill="#A7F3D0"/>
      <path d="M 378 486 C 396 448, 446 448, 464 482" fill="none" stroke="#0F172A" stroke-width="7.5" stroke-linecap="round"/>
    </g>
    <g>
      <path d="M 564 488 C 580 456, 624 456, 640 488 C 626 518, 578 518, 564 488 Z" fill="#FFFFFF"/>
      <ellipse cx="601" cy="488" rx="20" ry="24" fill="#059669" stroke="#064E3B" stroke-width="2.5"/>
      <circle cx="601" cy="489" r="9" fill="#022C22"/>
      <circle cx="593" cy="477" r="6" fill="#FFFFFF"/>
      <circle cx="608" cy="498" r="3" fill="#A7F3D0"/>
      <path d="M 560 482 C 578 448, 628 448, 646 486" fill="none" stroke="#0F172A" stroke-width="7.5" stroke-linecap="round"/>
    </g>
  `, ECHO_DEFS),

  '04_mouth.png': svgDoc(`
    <!-- Combined Mouth for Progressive Lip-Sync Stretch -->
    <path d="M 488 588 Q 512 606 536 588" fill="none" stroke="#A65E57" stroke-width="4" stroke-linecap="round"/>
  `, ECHO_DEFS),

  '05_hair_front.png': svgDoc(`
    <path d="M 332 455 C 325 275, 420 220, 512 220 C 604 220, 699 275, 692 455 C 674 395, 650 375, 634 456 C 618 400, 588 370, 566 444 C 544 390, 524 358, 512 452 C 500 358, 480 390, 458 444 C 436 370, 406 400, 390 456 C 374 375, 350 395, 332 455 Z"
          fill="url(#echoHair)" stroke="#065F46" stroke-width="3.8" stroke-linejoin="round"/>
    <path d="M 405 322 Q 465 300 512 316 Q 560 300 618 322" fill="none" stroke="#ECFDF5" stroke-width="7" stroke-linecap="round" opacity="0.55"/>
  `, ECHO_DEFS),

  '06_accessory_ears.png': svgDoc(`
    <!-- Cyber Cat-Ear Headphones -->
    <path d="M 340 330 L 352 215 L 430 275 Z" fill="#1E293B" stroke="#0F172A" stroke-width="4" stroke-linejoin="round"/>
    <path d="M 358 308 L 365 245 L 410 282 Z" fill="#34D399"/>
    <path d="M 684 330 L 672 215 L 594 275 Z" fill="#1E293B" stroke="#0F172A" stroke-width="4" stroke-linejoin="round"/>
    <path d="M 666 308 L 659 245 L 614 282 Z" fill="#34D399"/>
  `, ECHO_DEFS),
};

const ECHO_PROJECT = {
  id: 'singular-echo',
  name: 'SinGular Echo (6 图层轻量版)',
  description: '仅 6 个基础图层的极简拆分模板：演示无需精细拆眼/拆嘴即可自动眨眼、声控张嘴与耳饰物理摆动。',
  version: 1,
  canvasWidth: W,
  canvasHeight: H,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  animation: DEFAULT_ANIM,
  layers: [
    makeLayer({ id: 'body', name: '身体 Body', filename: '01_body.png', role: 'body', zIndex: 20, depth: 0.25, attachTo: 'body' }),
    makeLayer({ id: 'head', name: '头部 Head', filename: '02_head.png', role: 'head', zIndex: 40, depth: 0.55, attachTo: 'head' }),
    makeLayer({ id: 'eyes', name: '合并眼睛 Eyes', filename: '03_eyes.png', role: 'eyes', zIndex: 50, depth: 0.68, attachTo: 'head' }),
    makeLayer({ id: 'mouth', name: '合并嘴巴 Mouth', filename: '04_mouth.png', role: 'mouth', zIndex: 55, depth: 0.7, attachTo: 'head' }),
    makeLayer({ id: 'hair_front', name: '前发 Front Hair', filename: '05_hair_front.png', role: 'hair_front', zIndex: 70, depth: 0.85, attachTo: 'head', physics: { enabled: true, stiffness: 120, damping: 10, gravity: 0.2, swayAmp: 0.9, windScale: 0.6, bendPower: 1.7, anchorMode: 'top' } }),
    makeLayer({ id: 'accessory', name: '猫耳耳机 Ears', filename: '06_accessory_ears.png', role: 'accessory', zIndex: 80, depth: 0.9, attachTo: 'head', physics: { enabled: true, stiffness: 155, damping: 8, gravity: 0.15, swayAmp: 1.15, windScale: 0.5, bendPower: 1.5, anchorMode: 'bottom' } }),
  ],
};

async function writeAvatar(project, parts) {
  const dir = path.join(ROOT, project.id);
  const assetsDir = path.join(dir, 'assets');
  await fs.mkdir(assetsDir, { recursive: true });
  await fs.writeFile(path.join(dir, 'avatar.json'), JSON.stringify(project, null, 2), 'utf-8');

  for (const [filename, svg] of Object.entries(parts)) {
    const png = renderPng(svg);
    await fs.writeFile(path.join(assetsDir, filename), png);
  }
  console.log(`Generated ${project.id} (${Object.keys(parts).length} PNG layers)`);
}

await writeAvatar(NOVA_PROJECT, novaParts);
await writeAvatar(ECHO_PROJECT, echoParts);
