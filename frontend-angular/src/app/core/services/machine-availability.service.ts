import { Injectable, inject } from '@angular/core';
import { resolveApiUrl } from './api-url.helper';

export interface MachineLockDate {
  date: string; // YYYY-MM-DD format
  machineId: string;
  modality: string;
  reason?: string;
}

@Injectable({
  providedIn: 'root'
})
export class MachineAvailabilityService {
  private apiUrl = resolveApiUrl();

  /**
   * Get all locked dates for a specific modality
   * @param modalityId - ct, mammogram, mri, ultrasound, xray
   * @returns Array of locked date strings in YYYY-MM-DD format
   */
  async getLockedDatesForModality(modalityId: string): Promise<string[]> {
    try {
      const response = await fetch(`${this.apiUrl}/machines?modality=${modalityId}`);
      
      if (!response.ok) {
        console.warn('Failed to fetch machines for modality:', modalityId);
        return [];
      }

      const result = await response.json();
      const machines = result.data || [];
      
      const lockedDates: string[] = [];
      
      for (const machine of machines) {
        // Check if machine is locked
        if (machine.status === 'locked' || machine.approvalStatus === 'approved') {
          // Get lock requests for this machine
          const lockReqResponse = await fetch(`${this.apiUrl}/machines/lock-requests`);
          
          if (lockReqResponse.ok) {
            const lockResult = await lockReqResponse.json();
            const lockRequests = lockResult.data || [];
            
            // Filter approved lock requests for this machine
            const machineLocks = lockRequests.filter((req: any) => 
              req.machineId === machine.id && 
              req.status === 'approved'
            );
            
            // Extract requested dates
            machineLocks.forEach((lock: any) => {
              if (lock.requestedDate) {
                // Convert to YYYY-MM-DD format
                const lockDate = new Date(lock.requestedDate);
                const dateStr = lockDate.toISOString().split('T')[0];
                if (!lockedDates.includes(dateStr)) {
                  lockedDates.push(dateStr);
                }
              }
            });
          }
        }
      }
      
      return lockedDates;
    } catch (error) {
      console.error('Error fetching locked dates:', error);
      return [];
    }
  }

  /**
   * Check if a specific date is available for booking for a modality
   * @param modalityId - ct, mammogram, mri, ultrasound, xray
   * @param date - Date string in YYYY-MM-DD format
   * @returns true if available, false if locked
   */
  async isDateAvailable(modalityId: string, date: string): Promise<boolean> {
    const lockedDates = await this.getLockedDatesForModality(modalityId);
    return !lockedDates.includes(date);
  }

  /**
   * Validate appointment date based on priority level
   * Priority determines maximum booking window FROM NOW
   * 
   * @param priority - P1, P2, P3, or P4
   * @param appointmentDate - Selected appointment date
   * @returns Object with isValid flag and error message if invalid
   */
  validateAppointmentDate(priority: string, appointmentDate: string): { isValid: boolean; error?: string } {
    // MANDATORY: Appointment Date is required for ALL priority levels (P1, P2, P3, P4)
    if (!appointmentDate) {
      return { 
        isValid: false, 
        error: 'Please select an appointment date.' 
      };
    }

    const now = new Date();
    const selectedDate = new Date(appointmentDate + 'T00:00:00');
    
    // Cannot book appointments in the past
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const selectedDateOnly = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
    
    if (selectedDateOnly < today) {
      return {
        isValid: false,
        error: 'Cannot book appointments in the past'
      };
    }
    
    const diffTime = selectedDate.getTime() - now.getTime();
    const diffHours = diffTime / (1000 * 60 * 60);
    const diffDays = Math.floor(diffHours / 24);

    switch (priority) {
      case 'P1': // Emergency: Can book within next 12 hours from now
        if (diffHours > 12) {
          return {
            isValid: false,
            error: 'P1 (Emergency) appointments can only be booked within the next 12 hours'
          };
        }
        break;

      case 'P2': // Urgent: Can book within next 48 hours from now
        if (diffHours > 48) {
          return {
            isValid: false,
            error: 'P2 (Urgent) appointments can only be booked within the next 48 hours'
          };
        }
        break;

      case 'P3': // Routine care: Can book up to 3 months ahead from now
      case 'P4': // Low priority: Can book up to 3 months ahead from now
        if (diffDays > 90) {
          return {
            isValid: false,
            error: `${priority} appointments can only be booked up to 3 months ahead`
          };
        }
        break;

      default:
        return { isValid: true };
    }

    return { isValid: true };
  }

  /**
   * Get human-readable booking window description for priority level
   */
  getBookingWindowDescription(priority: string): string {
    switch (priority) {
      case 'P1':
        return 'Emergency: Can book appointments within the next 12 hours';
      case 'P2':
        return 'Urgent: Can book appointments within the next 48 hours';
      case 'P3':
        return 'Routine Care: Can book appointments up to 3 months ahead';
      case 'P4':
        return 'Low Priority: Can book appointments up to 3 months ahead';
      default:
        return '';
    }
  }

  /**
   * Get minimum and maximum allowed dates for priority level
   * Returns the booking window FROM NOW based on priority
   */
  getAllowedDateRange(priority: string): { minDate: string; maxDate: string } {
    const now = new Date();
    const minDate = new Date(now);
    const maxDate = new Date(now);

    // Minimum is always today
    minDate.setHours(0, 0, 0, 0);

    switch (priority) {
      case 'P1': // Emergency: Within next 12 hours
        maxDate.setHours(maxDate.getHours() + 12);
        break;

      case 'P2': // Urgent: Within next 48 hours
        maxDate.setHours(maxDate.getHours() + 48);
        break;

      case 'P3': // Routine Care: Up to 3 months ahead
      case 'P4': // Low Priority: Up to 3 months ahead
        maxDate.setDate(maxDate.getDate() + 90);
        break;

      default:
        maxDate.setFullYear(maxDate.getFullYear() + 1);
    }

    return {
      minDate: minDate.toISOString().split('T')[0],
      maxDate: maxDate.toISOString().split('T')[0]
    };
  }
}
