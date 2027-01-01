import { RemoteJob } from '../types/jobSearch';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { collection, doc, writeBatch, getDoc, setDoc } from 'firebase/firestore';

const LOCAL_CUTOFF_KEY = 'cv_maker_newest_published_at';
const SYNC_DOC_PATH = 'job_sync_state';
const SYNC_DOC_ID = 'remote_jobs_sync';
const ARCHIVE_COLLECTION = 'archived_jobs';
const MAX_BATCH_SIZE = 400;

export async function getNewestArchivedPublishedDate(): Promise<string | null> {
  const localVal = localStorage.getItem(LOCAL_CUTOFF_KEY);

  if (!isFirebaseConfigured() || !db) {
    return localVal || null;
  }

  try {
    const snap = await getDoc(doc(db, SYNC_DOC_PATH, SYNC_DOC_ID));
    if (snap.exists()) {
      const data = snap.data();
      if (data && typeof data.newestPublishedAt === 'string') {
        localStorage.setItem(LOCAL_CUTOFF_KEY, data.newestPublishedAt);
        return data.newestPublishedAt;
      }
    }
  } catch (err) {
    console.warn('[Firebase Archive] Failed to fetch sync cutoff date:', err);
  }

  return localVal || null;
}

export function filterNewestJobsOnly(
  jobs: RemoteJob[],
  cutoffIsoDate?: string | null
): RemoteJob[] {
  if (!cutoffIsoDate) return jobs;
  const cutoffTime = new Date(cutoffIsoDate).getTime();
  if (Number.isNaN(cutoffTime)) return jobs;

  return jobs.filter(job => {
    if (!job.publishedAt) return true;
    const pubTime = new Date(job.publishedAt).getTime();
    if (Number.isNaN(pubTime)) return true;
    return pubTime > cutoffTime;
  });
}

function findMaxPublishedDate(jobs: RemoteJob[], currentMax?: string | null): string | null {
  let maxTime = currentMax ? new Date(currentMax).getTime() : 0;
  let maxDateStr: string | null = currentMax || null;

  jobs.forEach(j => {
    if (!j.publishedAt) return;
    const t = new Date(j.publishedAt).getTime();
    if (!Number.isNaN(t) && t > maxTime) {
      maxTime = t;
      maxDateStr = j.publishedAt;
    }
  });

  return maxDateStr;
}

export async function archiveJobsToCloud(
  jobs: RemoteJob[]
): Promise<{ savedCount: number; isCloud: boolean; newestDate: string | null }> {
  if (!Array.isArray(jobs) || jobs.length === 0) {
    return { savedCount: 0, isCloud: false, newestDate: null };
  }

  const existingCutoff = await getNewestArchivedPublishedDate();
  const newestDate = findMaxPublishedDate(jobs, existingCutoff);

  if (newestDate) {
    localStorage.setItem(LOCAL_CUTOFF_KEY, newestDate);
  }

  if (!isFirebaseConfigured() || !db) {
    return { savedCount: jobs.length, isCloud: false, newestDate };
  }

  try {
    const firestoreDb = db;
    const colRef = collection(firestoreDb, ARCHIVE_COLLECTION);
    const slice = jobs.slice(0, MAX_BATCH_SIZE);
    const batch = writeBatch(firestoreDb);

    slice.forEach(j => {
      const safeId = (j.id || `${j.source}_${Date.now()}`).replace(/[^\w-]/g, '_');
      const docRef = doc(colRef, safeId);
      batch.set(docRef, {
        id: j.id,
        title: j.title,
        company: j.company,
        source: j.source,
        location: j.location,
        region: j.region,
        publishedAt: j.publishedAt,
        salarySummary: j.salarySummary || null,
        url: j.url,
        archivedAt: new Date().toISOString()
      }, { merge: true });
    });

    await batch.commit();

    if (newestDate) {
      await setDoc(doc(firestoreDb, SYNC_DOC_PATH, SYNC_DOC_ID), {
        newestPublishedAt: newestDate,
        lastSyncedAt: new Date().toISOString()
      }, { merge: true });
    }

    return { savedCount: slice.length, isCloud: true, newestDate };
  } catch (err) {
    console.warn('[Firebase Archive] Batch write to Firestore failed:', err);
    return { savedCount: jobs.length, isCloud: false, newestDate };
  }
}
