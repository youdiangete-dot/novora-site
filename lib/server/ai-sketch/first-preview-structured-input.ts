import "server-only";
import {v3GenerationNotes} from "../../design-intake-v3";
import { formatIndividualStoneSize,getIntakeIssues } from "../../design-intake-completeness";

import { createHash } from "node:crypto";

import {
  type NovoraDesignSpec,
  validateNovoraDesignSpec,
} from "./design-spec";
import {
  type NovoraHandSketchInstruction,
  validateNovoraHandSketchInstruction,
} from "./hand-sketch-instruction";
import {
  structureConceptBriefForInstantPreview,
  type InstantPreviewAgentStructuredInput,
} from "./instant-preview-agent-core";
import {
  executeNovoraJewelryDesignSkills,
  type NovoraJewelryDesignSkillsFailureCategory,
} from "./jewelry-design-skills";
import { isValidFirstPreviewPublicReference } from "./first-preview-generated-assets-contract";

export type FirstPreviewStructuredGenerationInput = Readonly<{
  structuredBrief: InstantPreviewAgentStructuredInput;
  designSpec: NovoraDesignSpec;
  handSketchInstruction: NovoraHandSketchInstruction;
  designSpecSha256: string;
  handSketchInstructionSha256: string;
}>;

export type FirstPreviewStructuredInputRejectStage =
  | "core_input"
  | "core_structure"
  | "jewelry_skills"
  | "output_contract"
  | "outer_exception";

export type JewelrySkillsDiagnosticErrorCategory =
  | "invalid_input"
  | "unsupported_input"
  | "internal_failure";

export type BuildFirstPreviewStructuredGenerationInputResult =
  | Readonly<{ ok: true; value: FirstPreviewStructuredGenerationInput }>
  | Readonly<{
      ok: false;
      category:
        | "invalid_structured_input"
        | "unsafe_input"
        | "oversized_input"
        | "contradictory_input";
      structuredInputRejectStage: FirstPreviewStructuredInputRejectStage;
      jewelrySkillsErrorCategory?: JewelrySkillsDiagnosticErrorCategory;
    }>;

const PIECE_TYPE_MAP: Readonly<Record<string, string>> = {
  ring: "ring",
  pendant_necklace: "pendant necklace",
  earrings: "earrings",
  bracelet_bangle: "bracelet bangle",
  other_custom: "custom jewelry",
};

const CUSTOM_JEWELRY_STRUCTURE_MAP: Readonly<Record<string, string>> = {
  custom_brooch_pin: "brooch",
  custom_cufflinks: "cufflink",
  custom_hair_jewelry: "hair jewelry",
  custom_pet_tag_keepsake: "pet tag / keepsake",
  custom_keychain_object: "keychain / small object",
  custom_symbolic_piece: "symbolic piece",
  not_sure: "custom jewelry type to confirm",
};

const LONG_TEXT_FIELDS = new Set([
  "designIntent",
  "aiSketchInstruction",
  "designDescription",
  "emotionalStory",
  "customLook",
  "referenceDetails",
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function readOwnValue(record: Record<string, unknown>, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  return descriptor && "value" in descriptor ? descriptor.value : undefined;
}

function readString(
  record: Record<string, unknown>,
  key: string,
  maximum = 2_000,
): string | null {
  const value = readOwnValue(record, key);
  if (typeof value !== "string" || value.length > maximum) return null;
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized || null;
}

function readStringList(
  record: Record<string, unknown>,
  key: string,
  maximumCount = 12,
): string[] {
  const value = readOwnValue(record, key);
  if (typeof value === "string") {
    const normalized = value.replace(/\s+/g, " ").trim();
    return normalized && normalized.length <= 500 ? [normalized] : [];
  }
  if (!Array.isArray(value) || value.length > maximumCount) return [];
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || item.length > 500) return [];
    const normalized = item.replace(/\s+/g, " ").trim();
    if (normalized) result.push(normalized);
  }
  return result;
}

function compact(values: Array<string | null>, maximum = 12): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))].slice(
    0,
    maximum,
  );
}

function joinBounded(values: Array<string | null>, fallback: string): string {
  const result = compact(values, 16).join("; ");
  return (result || fallback).slice(0, 2_000);
}

function selectBriefRecord(payload: unknown): Record<string, unknown> | null {
  if (!isPlainRecord(payload)) return null;
  const brief = readOwnValue(payload, "brief");
  if (isPlainRecord(brief)) return brief;
  const conceptBrief = readOwnValue(payload, "conceptBrief");
  return isPlainRecord(conceptBrief) ? conceptBrief : payload;
}

function selectGenerationValidationRecord(
  brief: Record<string, unknown>,
): Record<string, unknown> {
  const generationInput: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(brief)) {
    if (key === "summaryItems") continue;
    generationInput[key] = readOwnValue(brief, key);
  }
  return generationInput;
}

function containsOversizedStructuredValue(
  value: unknown,
  key = "",
  depth = 0,
): boolean {
  if (depth > 4) return true;
  if (typeof value === "string") {
    return value.length > (LONG_TEXT_FIELDS.has(key) ? 2_000 : 500);
  }
  if (Array.isArray(value)) {
    return (
      value.length > 12 ||
      value.some((item) => containsOversizedStructuredValue(item, key, depth + 1))
    );
  }
  if (!isPlainRecord(value)) return false;
  const keys = Object.keys(value);
  if (keys.length > 100) return true;
  return keys.some((childKey) =>
    containsOversizedStructuredValue(
      readOwnValue(value, childKey),
      childKey,
      depth + 1,
    ),
  );
}

function mapPieceType(value: string | null): string | null {
  if (!value) return null;
  return PIECE_TYPE_MAP[value.toLowerCase()] ?? value;
}

function readStoneString(
  brief: Record<string, unknown>,
  key: string,
): string | null {
  const value = readString(brief, key, 500);
  return value === "not_sure" ? null : value;
}

function buildStoneInput(brief: Record<string, unknown>): unknown[] {
  const direct = readOwnValue(brief, "stones");
  if (Array.isArray(direct) && readOwnValue(brief,"designAnswersV3")===undefined) return direct;

  const logic=readString(brief,"stoneLogic",500);
  const structure=readString(brief,"structure",500);
  if(logic==="none")return [];
  if(structure==="necklace_station"){
    const station=readStoneString(brief,"stationType");
    if(station==="metal_motif_stations")return [];
    return [{role:"multiple repeated stones",type:station==="pearl_bead_stations"?"pearl or bead stations":station==="small_stone_stations"?"gemstone stations, type to confirm":"mixed station elements; exact stone selection to confirm",shape:null,color:null,setting:readStoneString(brief,"stationSetting"),orientation:null,sizeRelationship:readStoneString(brief,"stationDetailSize"),relationshipToOtherStones:readStoneString(brief,"stationSpacing")}];
  }
  if(logic==="optional_stone"&&!readStoneString(brief,"focalStoneType"))return [];
  if(structure==="ring_multi_stone"||structure==="ring_eternity_band"||logic==="multi_stone"||logic==="repeated_stone"){
    const cut=readStoneString(brief,"multiStoneShapeMix")??readStoneString(brief,"focalStoneShape");
    const shape=cut==="designer_recommend"?"designer recommendation; exact shape not confirmed":cut==="benzene_hexagon"?"benzene-ring-inspired six-sided hexagonal fancy cut":cut==="other_fancy_cut"||cut==="custom"||cut==="same_shape"||cut==="mixed_shapes"?readStoneString(brief,"multiStoneLayout")??"fancy cut, exact shape to confirm":cut;
    const coverage=readStoneString(brief,"repeatedStoneCoverage");
    const size=readStoneString(brief,"multiStoneSizeRelationship");
    const group={role:"multiple repeated stones",type:readStoneString(brief,"multiStoneTypeMix")==="designer_recommend"?"designer recommendation; stone type not confirmed":readStoneString(brief,"multiStoneTypeMix"),
      color:readStoneString(brief,"focalStoneColor"),shape,
      sizeRelationship:joinBounded([size==="same_size_stones"?"equal sized stones":size,formatIndividualStoneSize(brief)],"per-stone size to confirm"),
      relationshipToOtherStones:coverage==="full_coverage"?(readString(brief,"pieceType")==="ring"?"continuous full circumference, 360 degree eternity ring":"continuous stone coverage along full intended jeweled length"):readStoneString(brief,"multiStoneLayout")??coverage,
      orientation:readStoneString(brief,"stoneDirection"),
      setting:(readStoneString(brief,"repeatedSettingStyle")??readStoneString(brief,"settingPreference")??readStoneString(brief,"stationSetting"))?.replaceAll("_"," ")??null};
    if(size==="center_larger_side_stones"&&logic==="multi_stone")return [{...group,role:"center",sizeRelationship:"larger center stone; "+formatIndividualStoneSize(brief)},{...group,role:"side stones",sizeRelationship:"smaller side stones; exact individual size to confirm"}];
    return [group];
  }

  const type = readStoneString(brief, "focalStoneType");
  const color = readStoneString(brief, "focalStoneColor");
  const rawShape=readStoneString(brief,"focalStoneShape");
  const shape=rawShape==="benzene_hexagon"?"benzene-ring-inspired six-sided hexagonal fancy cut":rawShape==="custom"||rawShape==="other_fancy_cut"?readStoneString(brief,"stoneDirection")??rawShape:rawShape;
  const rawSize = readStoneString(brief, "focalStoneSize");
  const size = rawSize==="designer_recommend"?"designer recommendation; exact main stone size pending":rawSize;
  const setting =
    readStoneString(brief,"settingPreference") ?? readStoneString(brief, "stationSetting") ??
    readStoneString(brief, "repeatedSettingStyle");
  const hasRequestedCenter =
    readString(brief, "stoneLogic", 500) === "center_stone" ||
    readString(brief, "structure", 500) === "ring_center_stone";
  if (!hasRequestedCenter && !type && !color && !shape && !size && !setting) return [];

  return [
    {
      role: "center",
      type,
      color,
      shape,
      setting,
      orientation: readStoneString(brief, "stoneDirection"),
      sizeRelationship: size,
      relationshipToOtherStones:
        readStoneString(brief, "multiStoneSizeRelationship"),
    },
  ];
}

function createCoreInput(payload: unknown): Record<string, unknown> | null {
  if (!isPlainRecord(payload)) return null;
  const brief = selectBriefRecord(payload);
  if (!brief) return null;

  const requestedLanguage =
    readString(brief, "language", 32) ?? readString(payload, "language", 32);
  if (requestedLanguage && requestedLanguage !== "en") return null;

  const ringStructure=readString(brief,"structure",500);
  if(typeof readOwnValue(brief,"stoneLogic")==="string"&&getIntakeIssues(brief).length)return null;
  if(ringStructure==="ring_multi_stone"||ringStructure==="ring_eternity_band"){
    const cut=readStoneString(brief,"multiStoneShapeMix");
    const coverage=readStoneString(brief,"repeatedStoneCoverage");
    if(!cut||!coverage||((cut==="other_fancy_cut"||cut==="custom")&&!readStoneString(brief,"multiStoneLayout")))return null;
    if(coverage==="full_coverage"&&readStoneString(brief,"multiStoneSizeRelationship")==="center_larger_side_stones")return null;
  }
  const rawPieceType =
    readString(brief, "pieceType", 500) ?? readString(payload, "pieceType", 500);
  const pieceType = mapPieceType(rawPieceType);
  if (!pieceType) return null;

  const directDesignIntent =
    readString(brief, "designIntent") ?? readString(payload, "designIntent");
  const designIntent =
    directDesignIntent ??
    joinBounded(
      [
        pieceType,
        readString(brief, "structure"),
        readString(brief, "subStructure"),
        readString(brief, "visualFocus"),
        readString(brief, "customPieceNote"),
      ],
      `${pieceType} concept direction`,
    );

  const v3=v3GenerationNotes(brief);
  if(v3.confirmed.join("; ").length>1400)return null;
  const customJewelryStructure = readString(brief, "structure", 500);
  const otherJewelryType =
    pieceType === "custom jewelry"
      ? customJewelryStructure
        ? CUSTOM_JEWELRY_STRUCTURE_MAP[customJewelryStructure] ?? null
        : null
      : readString(brief, "otherJewelryType", 500);

  return {
    pieceType,
    pieceSubtype:
      readString(brief, "subStructure", 500) ??
      readString(brief, "structure", 500),
    otherJewelryType,
    designIntent,
    designDescription: joinBounded(
      [
        ...v3.confirmed,
        readString(brief, "designDescription"),
        readString(brief, "emotionalStory"),
        readString(brief, "customLook"),
        readString(brief, "referenceDetails"),
        readString(brief, "customUse", 500),
        readString(brief,"mustInclude",500),
        readString(brief,"stationNote",500),
        readString(brief,"braceletStructureNote",500),
        readString(brief,"chainNote",500),
        readStoneString(brief,"chainStyle")?"chain style: "+readStoneString(brief,"chainStyle"):null,
        readStoneString(brief,"stationType")?"station type: "+readStoneString(brief,"stationType"):null,
        readStoneString(brief,"stationSpacing")?"station spacing: "+readStoneString(brief,"stationSpacing"):null,
        readStoneString(brief,"stationDetailSize")?"station stone scale: "+readStoneString(brief,"stationDetailSize"):null,
        readStoneString(brief,"engravingDirection")?"engraving: "+readStoneString(brief,"engravingDirection"):null,
        readStoneString(brief,"customTextPattern")?"custom text pattern: "+readStoneString(brief,"customTextPattern"):null,
        readStoneString(brief,"optionalStoneDirection"),
      ],
      "Concept direction supplied through NOVORA guided intake.",
    ),
    styleDirection: compact([
      ...readStringList(brief, "styleDirection"),
      readString(brief, "silhouette", 500),
      readString(brief, "finishDirection", 500),
    ]),
    materialDirection: compact([
      ...readStringList(brief, "materialDirection"),
      readString(brief, "metalDirection", 500),
      ["14k_gold","18k_gold"].includes(readString(brief,"metalDirection",500)??"")?readString(brief,"goldColor",500):null,
      readString(brief, "customMetalDirection", 500),
    ]),
    stones: buildStoneInput(brief),
    centerStoneDirection: joinBounded(
      [
        readString(brief, "centerStoneDirection"),
        readString(brief, "stoneDirection"),
        readString(brief, "focalStoneShape"),
      ],
      "stone orientation to confirm",
    ),
    stoneArrangement: joinBounded(
      [
        readString(brief, "stoneArrangement"),
        readString(brief, "multiStoneLayout"),
        readStoneString(brief, "repeatedStoneCoverage")==="full_coverage"?(pieceType==="ring"?"continuous full circumference with multiple stones on all sides":"continuous stones along full intended jeweled length"):readStoneString(brief,"repeatedStoneCoverage"),
      ],
      "stone arrangement to confirm",
    ),
    dimensions: compact([
      ...readStringList(brief, "dimensions"),
      readString(brief, "sizeDirection", 500),
      readStoneString(brief,"pieceFit")?(readString(brief,"pieceType")==="ring"?"ring size: ":"wearer size or length: ")+readStoneString(brief,"pieceFit"):null,
      readStoneString(brief,"bandWidthDirection")?"band width: "+readStoneString(brief,"bandWidthDirection"):null,
      readStoneString(brief,"bandProfileDirection")?"band profile: "+readStoneString(brief,"bandProfileDirection"):null,
      readString(brief, "focalStoneSize", 500),
      readString(brief, "customScale", 500),
      readStoneString(brief, "chainLength"),
      readStoneString(brief,"chainThickness")?"chain thickness: "+readStoneString(brief,"chainThickness"):null,
    ]),
    composition:
      readString(brief, "composition", 500) ??
      readString(brief, "visualFocus", 500) ??
      readString(brief, "silhouette", 500),
    motif:
      readString(brief, "motif", 500) ??
      readString(brief, "customSymbol", 500) ??
      readString(brief, "personalization", 500),
    colorDirection:
      readString(brief, "colorDirection", 500) ??
      readString(brief, "focalStoneColor", 500),
    wearabilityRequirements: compact([
      ...readStringList(brief, "wearabilityRequirements"),
      readString(brief, "wearability", 500),
      readString(brief, "customWearable", 500),
    ]),
    manufacturingConstraints: compact([
      ...readStringList(brief, "manufacturingConstraints"),
      readString(brief, "productionConcernNote", 500),
      readString(brief,"mustInclude",500),
      readStoneString(brief,"earringPairDirection")==="single_earring"?"single earring only":readStoneString(brief,"earringPairDirection")==="pair"?"earring pair; matching or asymmetric according to confirmed left/right arrangement":null,
    ]),
    referenceObservations: compact([
      ...readStringList(brief, "referenceObservations"),
      readString(brief, "referenceDetails", 500),
      readString(brief, "referenceNotes", 500),
    ]),
    unknowns: compact([
      ...readStringList(brief, "unknowns"),
      readString(brief, "manualConfirmation", 500),
      ...v3.unknown,
    ]),
    avoid: compact([
      ...readStringList(brief, "avoid"),
      readString(brief, "mustAvoid", 500),
      ...v3.avoid,
    ]),
    requestedViews:
      readStringList(brief, "requestedViews").length > 0
        ? readStringList(brief, "requestedViews")
        : ["front view", "side profile", "setting detail"],
  };
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function sha256Canonical(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

function mapFailureCategory(
  category: string,
): "invalid_structured_input" | "unsafe_input" | "oversized_input" | "contradictory_input" {
  if (category === "unsafe_input") return "unsafe_input";
  if (category === "oversized_input") return "oversized_input";
  if (category === "contradictory_input") return "contradictory_input";
  return "invalid_structured_input";
}

function mapJewelrySkillsDiagnosticErrorCategory(
  category: NovoraJewelryDesignSkillsFailureCategory,
): JewelrySkillsDiagnosticErrorCategory | undefined {
  if (
    category === "invalid_input" ||
    category === "unsupported_input" ||
    category === "internal_failure"
  ) {
    return category;
  }
  return undefined;
}

function buildFirstPreviewStructuredGenerationInputUnsafe(input: {
  payload: unknown;
  publicReference: string;
}): BuildFirstPreviewStructuredGenerationInputResult {
  if (!isValidFirstPreviewPublicReference(input.publicReference)) {
    return {
      ok: false,
      category: "invalid_structured_input",
      structuredInputRejectStage: "core_input",
    };
  }

  const selectedBrief = selectBriefRecord(input.payload);
  if (!selectedBrief) {
    return {
      ok: false,
      category: "invalid_structured_input",
      structuredInputRejectStage: "core_input",
    };
  }
  if (
    containsOversizedStructuredValue(
      selectGenerationValidationRecord(selectedBrief),
    )
  ) {
    return {
      ok: false,
      category: "oversized_input",
      structuredInputRejectStage: "core_input",
    };
  }

  const coreInput = createCoreInput(input.payload);
  if (!coreInput) {
    return {
      ok: false,
      category: "invalid_structured_input",
      structuredInputRejectStage: "core_input",
    };
  }

  const structured = structureConceptBriefForInstantPreview(coreInput);
  if (structured.ok === false) {
    return {
      ok: false,
      category: mapFailureCategory(structured.error.category),
      structuredInputRejectStage: "core_structure",
    };
  }

  const skills = executeNovoraJewelryDesignSkills(structured.value);
  if (skills.ok === false) {
    const jewelrySkillsErrorCategory =
      mapJewelrySkillsDiagnosticErrorCategory(skills.error.category);
    return {
      ok: false,
      category: mapFailureCategory(skills.error.category),
      structuredInputRejectStage: "jewelry_skills",
      ...(jewelrySkillsErrorCategory
        ? { jewelrySkillsErrorCategory }
        : {}),
    };
  }

  const designSpec: NovoraDesignSpec = {
    ...skills.value.designSpec,
    public_reference: input.publicReference,
  };
  const handSketchInstruction: NovoraHandSketchInstruction = {
    ...skills.value.handSketchInstruction,
    public_reference: input.publicReference,
  };

  if (
    !validateNovoraDesignSpec(designSpec).ok ||
    !validateNovoraHandSketchInstruction(handSketchInstruction).ok ||
    designSpec.public_reference !== handSketchInstruction.public_reference ||
    designSpec.spec_version !== handSketchInstruction.design_spec_version ||
    designSpec.language !== handSketchInstruction.language ||
    designSpec.piece_type !==
      handSketchInstruction.source_design_spec_summary.piece_type
  ) {
    return {
      ok: false,
      category: "invalid_structured_input",
      structuredInputRejectStage: "output_contract",
    };
  }

  return {
    ok: true,
    value: {
      structuredBrief: structured.value,
      designSpec,
      handSketchInstruction,
      designSpecSha256: sha256Canonical(designSpec),
      handSketchInstructionSha256: sha256Canonical(handSketchInstruction),
    },
  };
}

export function buildFirstPreviewStructuredGenerationInput(input: {
  payload: unknown;
  publicReference: string;
}): BuildFirstPreviewStructuredGenerationInputResult {
  try {
    return buildFirstPreviewStructuredGenerationInputUnsafe(input);
  } catch {
    return {
      ok: false,
      category: "invalid_structured_input",
      structuredInputRejectStage: "outer_exception",
    };
  }
}

