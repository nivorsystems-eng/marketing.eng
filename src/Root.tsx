import React from 'react';
import {Composition} from 'remotion';
import {DoodleSheet} from './skits/DoodleSheet';
import {VisualPreview} from './skits/VisualPreview';
import {STYLE_COMPARE_FRAMES, StyleCompare} from './skits/StyleCompare';
import {PaperArt} from './explainer/PaperFrame';
import {TinkerSheet} from './skits/TinkerSheet';
import {TinkerTest} from './skits/TinkerTest';
import {MotionTest} from './skits/MotionTest';
import {calculateExplainerMetadata, FPS, type ExplainerProps} from './explainer/Explainer';
import {Whiteboard, WhiteboardVertical} from './explainer/Whiteboard';
import {MoneyShort} from './explainer/MoneyShort';
import {LaunchFilm} from './launch/LaunchFilm';
import {ELEMENTS} from './nivora/Elements';
import {NivoraTenK} from './nivora/TenK';
import {NivorAd} from './nivor/NivorAd';
import {PressBoard} from './press/PressBoard';
import {NivorPress} from './nivor/NivorPress';
import {INTRO_FRAMES, NivorIntro} from './nivor/NivorIntro';
import {BUILD_FRAMES, NivorBuild} from './nivor/NivorBuild';
import {NivorTumbler, TUMBLER_FRAMES} from './nivor/NivorTumbler';
import {NivorTumblerPremium, PREMIUM_FRAMES} from './nivor/NivorTumblerPremium';
import {GLASS_FRAMES, NivorGlass} from './nivor/NivorGlass';
import {GLASS_PROOF_FRAMES, GlassProof} from './nivor/GlassProof';
import {GLASS3D_FRAMES, Glass3DProof} from './nivor/Glass3DProof';
import {Clarity, CLARITY_FRAMES} from './nivor/Clarity';
import {NivorRange, RANGE_FRAMES} from './nivor/NivorRange';
import {GlassLab, GLASSLAB_FRAMES} from './nivor/GlassLab';
import {NivorOutro, OUTRO_FRAMES} from './nivor/NivorOutro';
import {CrystalHero, HERO_FRAMES} from './nivor/CrystalHero';
import {NivorOutroV3, OUTRO_V3_FRAMES} from './nivor/NivorOutroV3';
import {LAUNCH_FILM_FRAMES, NivorLaunchFilm} from './nivor/NivorLaunchFilm';
import {SAMPLES} from './samples/registry';
import {CU_FRAMES, ChristmasUnlockedFilm, ChristmasUnlockedHook, hookFrames} from './clients/ChristmasUnlockedFilm';
import {LAUNCH_FRAMES, NivorLaunch} from './nivor/NivorLaunch';
import {NivorPFP, PFP_SIZE} from './nivor/NivorPFP';
import {BannerCampaign, BANNERS, NivorBanner} from './nivor/NivorBanner';

export const Root: React.FC = () => (
  <>
    {/* Nivora entertainment #1: What $10K a month actually looks like */}
    <Composition id="NivoraTenK" component={NivoraTenK} durationInFrames={FPS * 60} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: 'nivora-10k'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
    {/* Nivora template-pack elements (1080x1920, chroma green or transparent) */}
    {Object.entries(ELEMENTS).map(([id, e]) => (
      <Composition key={id} id={`NV-${id}`} component={e.component} durationInFrames={e.frames} fps={30} width={1080} height={1920}
        defaultProps={{variant: e.variants[0], bg: 'green' as const}} />
    ))}
    {/* PRESS art direction style board (owner chose B, 2026-10-12): stills only */}
    <Composition id="PressBoard" component={PressBoard} durationInFrames={360} fps={30} width={1080} height={1920} />
    {/* Nivor logo intro / sting: the opener for every Nivor film + fast motion/sound test bed */}
    <Composition id="NivorIntro" component={NivorIntro} durationInFrames={INTRO_FRAMES} fps={30} width={1080} height={1920}
      defaultProps={{click: 'a' as const}} />
    {/* Nivor logo sting v2: the N is built, then clicks (owner shortlist: blueprint, tumbler) */}
    <Composition id="NivorBlueprint" component={NivorBuild} durationInFrames={BUILD_FRAMES} fps={30} width={1080} height={1920}
      defaultProps={{concept: 'blueprint' as const}} />
    <Composition id="NivorTumbler" component={NivorBuild} durationInFrames={BUILD_FRAMES} fps={30} width={1080} height={1920}
      defaultProps={{concept: 'tumbler' as const}} />
    {/* Nivor logo sting v3: neon tumbler in the dark launch look (owner pick) */}
    <Composition id="NivorTumblerNeon" component={NivorTumbler} durationInFrames={TUMBLER_FRAMES} fps={30} width={1080} height={1920} />
    {/* Nivor sting PREMIUM CUT: cinematic, Tesla-door sound; outro / end card + 1 s sting trim */}
    <Composition id="NivorTumblerPremium" component={NivorTumblerPremium} durationInFrames={PREMIUM_FRAMES} fps={30} width={1080} height={1920} />
    {/* Nivor sting HYPERGLASS on white (owner pick over neon): same mechanism + Tesla sound as the premium cut */}
    <Composition id="NivorGlass" component={NivorGlass} durationInFrames={GLASS_FRAMES} fps={30} width={1080} height={1920} />
    {/* Hyperglass feasibility proofs (2026-10-12): SVG refraction + water motion, and true 3D transmission glass */}
    <Composition id="GlassProof" component={GlassProof} durationInFrames={GLASS_PROOF_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Glass3DProof" component={Glass3DProof} durationInFrames={GLASS3D_FRAMES} fps={30} width={1080} height={1920} />
    {/* CLARITY: 10 s hyperglass + liquid-light pressure test (render with --gl=swangle) */}
    <Composition id="Clarity" component={Clarity} durationInFrames={CLARITY_FRAMES} fps={30} width={1080} height={1920} />
    {/* NIVOR RANGE ad (20 s): three concept SaaS launches in a glass/water frame → crystal N (render --gl=swangle) */}
    <Composition id="NivorRange" component={NivorRange} durationInFrames={RANGE_FRAMES} fps={30} width={1080} height={1920} />
    {/* GLASS LAB: finale N on the Glass Formula v1 (render --gl=swangle) */}
    <Composition id="GlassLab" component={GlassLab} durationInFrames={GLASSLAB_FRAMES} fps={30} width={1080} height={1920} />
    {/* NIVOR OUTRO: brand end-card on Crystal v2, ray-traced glass in a real HDRI sky (render --gl=swangle) */}
    <Composition id="CrystalHero" component={CrystalHero} durationInFrames={HERO_FRAMES} fps={30} width={1080} height={1920} />
    {/* Nivor LAUNCH FILM v1 (launch day Oct 20): product as hero, 30 s; 4:5 feed crop = y 240..1590 */}
    {(['santa', 'elf', 'reveal'] as const).map((v) => (
      <Composition key={v} id={`CUHook-${v}`} component={ChristmasUnlockedHook} durationInFrames={hookFrames(v)} fps={30} width={1080} height={1920} defaultProps={{variant: v, muted: false}} />
    ))}
    {SAMPLES.map((x) => (
      <Composition key={x.id} id={x.id} component={x.component} durationInFrames={x.frames} fps={30} width={1080} height={1920} defaultProps={{muted: false}} />
    ))}
    <Composition id="ChristmasUnlockedFilm" component={ChristmasUnlockedFilm} durationInFrames={CU_FRAMES} fps={30} width={1080} height={1920} defaultProps={{muted: true}} />
    <Composition id="NivorLaunchFilm" component={NivorLaunchFilm} durationInFrames={LAUNCH_FILM_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="NivorOutro" component={NivorOutro} durationInFrames={OUTRO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="NivorOutroV3" component={NivorOutroV3} durationInFrames={OUTRO_V3_FRAMES} fps={30} width={1080} height={1920} />
    {/* FINAL launch ad (2026-10-14): Range + crystal outro, composited */}
    {Object.entries(BANNERS).map(([id, [w, h]]) => (
      <Composition key={id} id={id} component={NivorBanner} durationInFrames={1} fps={30} width={w} height={h} defaultProps={{w, h}} />
    ))}
    <Composition id="BannerXCampaign" component={BannerCampaign} durationInFrames={1} fps={30} width={3000} height={1000}
      defaultProps={{bg: 'banners/BannerX.png', w: 3000, h: 1000, line: 'Launch films for SaaS.', pill: '3 FOUNDING SPOTS · $997'}} />
    <Composition id="BannerLinkedInCampaign" component={BannerCampaign} durationInFrames={1} fps={30} width={2256} height={382}
      defaultProps={{bg: 'banners/BannerLinkedIn.png', w: 2256, h: 382, line: 'Launch films for SaaS.', pill: '3 FOUNDING SPOTS · $997'}} />
 <Composition id="NivorPFP" component={NivorPFP} durationInFrames={1} fps={30} width={PFP_SIZE} height={PFP_SIZE} />
    <Composition id="NivorLaunch" component={NivorLaunch} durationInFrames={LAUNCH_FRAMES} fps={30} width={1080} height={1920} />
    {/* Nivor ad v2 in PRESS (2026-10-12) */}
    <Composition id="NivorPress" component={NivorPress} durationInFrames={FPS * 60} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: 'nivor-ad'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
    {/* Nivor B2B ad: "We made this film. We'll make yours." (motion-only, 2026-10-12) */}
    <Composition id="NivorAd" component={NivorAd} durationInFrames={FPS * 60} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: 'nivor-ad'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
    {/* SaaS launch-film Short (kit/BLUEPRINT-MAX.md, 2026-10-12) */}
    <Composition id="LaunchFilm" component={LaunchFilm} durationInFrames={FPS * 60} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: 'launch-ai'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
    {/* Stick man, Hormozi-style money Shorts (owner, 2026-10-11): the Tinkerer on screen the whole video */}
    <Composition
      id="MoneyShort"
      component={MoneyShort}
      durationInFrames={FPS * 60}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{slug: 'm100-hormozi'} as ExplainerProps}
      calculateMetadata={calculateExplainerMetadata}
    />
    {/* MAIN FORMAT (2026-10-10): vertical 9:16 Shorts whiteboard */}
    <Composition
      id="WhiteboardVertical"
      component={WhiteboardVertical}
      durationInFrames={FPS * 60}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{slug: 'arrival-fallacy'} as ExplainerProps}
      calculateMetadata={calculateExplainerMetadata}
    />
    {/* legacy landscape 16:9 whiteboard (same engine) */}
    <Composition
      id="Whiteboard"
      component={Whiteboard}
      durationInFrames={FPS * 60}
      fps={FPS}
      width={1920}
      height={1080}
      defaultProps={{slug: 'arrival-fallacy'} as ExplainerProps}
      calculateMetadata={calculateExplainerMetadata}
    />
    {/* Retired 2026-10-10 (owner: no stick figures): BananaSkit, Explainer (stickman narrator), PoseSheet.
        Their source stays in git history and src/skits, src/explainer/Narrator.tsx; they are no longer renderable. */}
    {/* every board doodle on one sheet: check new drawings before training uses them */}
    <Composition id="DoodleSheet" component={DoodleSheet} durationInFrames={1} fps={30} width={1920} height={1080} />
    {/* source of public/frames/paper-9x16.png (static paper frame; rendered once, then used as an image) */}
    <Composition id="PaperStill" component={PaperArt} durationInFrames={1} fps={30} width={1080} height={1920} />
    {/* A/B test style B: annotated motion (one scene of The Memory Gap) */}
    <Composition id="MotionTest" component={MotionTest} durationInFrames={Math.round(30 * 9.55)} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: '_motion-test'} as ExplainerProps}
      calculateMetadata={async (o) => ({...(await calculateExplainerMetadata(o)), durationInFrames: Math.round(30 * 9.55)})} />
    {/* go/no-go test: the Tinkerer talks to camera, turns, and draws with his own hand */}
    <Composition id="TinkerTest" component={TinkerTest} durationInFrames={FPS * 15} fps={FPS} width={1080} height={1920}
      defaultProps={{slug: '_tinker-test'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
    {/* model sheet of the code-drawn Tinkerer host next to the generated reference poses */}
    <Composition id="TinkerSheet" component={TinkerSheet} durationInFrames={1} fps={30} width={1920} height={1080} />
    {/* look test: current marker style vs 'smooth', side by side (vertical panes) */}
    <Composition id="StyleCompare" component={StyleCompare} durationInFrames={STYLE_COMPARE_FRAMES} fps={30} width={2160} height={1920} />
    {/* one board visual over time, for testing new visual types without narration */}
    <Composition id="VisualPreview" component={VisualPreview} durationInFrames={600} fps={30} width={1920} height={1080}
      defaultProps={{visual: {type: 'title', text: 'PREVIEW'}} as any} />
  </>
);
