import type { FieldDescriptor } from '../../domain/fields/field.types';
import { PAGE_RECORD_PROFILES } from '../profiles/page-record-profile';
import { detectRecordGroups, type PageRecordGroup } from '../adapters/experience-groups';
import { scanDocument } from './dom-scanner';

export interface DetectedProfile { profileId: string; confidence: number; reasons: string[] }
export interface PageScanResult {
  scanId: string;
  documentVersion: number;
  fields: FieldDescriptor[];
  recordGroups: PageRecordGroup[];
  detectedProfiles: DetectedProfile[];
}

let documentVersion = 0;

export function scanPage(documentRoot: Document = document): PageScanResult {
  const scanId = crypto.randomUUID();
  const rawFields = scanDocument(documentRoot);
  const detectedProfiles = PAGE_RECORD_PROFILES.flatMap((profile) => {
    const detection = profile.detect(documentRoot);
    return detection ? [{ profileId: profile.adapterId, ...detection }] : [];
  });
  const recordGroups = detectRecordGroups(rawFields, documentRoot, scanId).filter((group) => detectedProfiles.some((profile) => profile.profileId === group.adapterId));
  const groupFields = new Map(recordGroups.flatMap((group) => group.fields.map((field) => [field.fieldId, field])));
  return { scanId, documentVersion: ++documentVersion, fields: rawFields.map((field) => groupFields.get(field.fieldId) ?? field), recordGroups, detectedProfiles };
}
