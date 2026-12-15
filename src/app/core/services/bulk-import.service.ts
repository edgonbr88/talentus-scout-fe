import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BulkImportJobResponse,
  GoogleSheetImportRequest,
  ScoutIndividualAthleteRequest,
  ScoutIndividualAthleteResponse,
  TutorActivationRequest,
  TutorRejectionRequest
} from '../models/bulk-import.model';

@Injectable({
  providedIn: 'root'
})
export class BulkImportService {
  private readonly apiUrl = '/api/v1/scout/bulk-import';
  private readonly authUrl = '/api/v1/auth/tutor';

  constructor(private http: HttpClient) {}

  uploadFile(file: File, sportCode?: string | null): Observable<BulkImportJobResponse> {
    const formData = new FormData();
    formData.append('file', file);
    if (sportCode) {
      formData.append('sportCode', sportCode);
    }
    return this.http.post<BulkImportJobResponse>(`${this.apiUrl}/upload`, formData);
  }

  importGoogleSheet(sheetUrlOrId: string, defaultSportCode?: string | null): Observable<BulkImportJobResponse> {
    const payload: GoogleSheetImportRequest = {
      sheetUrlOrId,
      ...(defaultSportCode ? { defaultSportCode } : {})
    };
    return this.http.post<BulkImportJobResponse>(`${this.apiUrl}/google-sheet`, payload);
  }

  registerIndividualAthlete(payload: ScoutIndividualAthleteRequest): Observable<ScoutIndividualAthleteResponse> {
    return this.http.post<ScoutIndividualAthleteResponse>(`${this.apiUrl}/individual`, payload);
  }

  getJobStatus(jobId: string): Observable<BulkImportJobResponse> {
    return this.http.get<BulkImportJobResponse>(`${this.apiUrl}/jobs/${jobId}`);
  }

  getScoutJobs(): Observable<BulkImportJobResponse[]> {
    return this.http.get<BulkImportJobResponse[]>(`${this.apiUrl}/jobs`);
  }

  downloadTemplate(format: 'xlsx' | 'csv' = 'xlsx', sportCode?: string | null): Observable<Blob> {
    const query = sportCode
      ? `format=${format}&sportCode=${encodeURIComponent(sportCode)}`
      : `format=${format}`;
    return this.http.get(`${this.apiUrl}/template?${query}`, {
      responseType: 'blob'
    });
  }

  downloadErrorReport(jobId: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/jobs/${jobId}/report`, {
      responseType: 'blob'
    });
  }

  activateTutor(payload: TutorActivationRequest): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.authUrl}/activate`, payload);
  }

  rejectTutor(payload: TutorRejectionRequest): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.authUrl}/reject`, payload);
  }
}
