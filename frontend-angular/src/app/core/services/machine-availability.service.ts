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
   * Validate appointment date based on priority level (Railway-style advance booking)
   * Priority determines WHEN booking opens. After opening, patient can book anytime until appointment.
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
    const selectedDate = new Date(appointmentDate);
    
    // Cannot book appointments in the past
    if (selectedDate < now) {
      return {
        isValid: false,
        error: 'Cannot book appointments in the past'
      };
    }
    
    const diffTime = selectedDate.getTime() - now.getTime();
    const diffHours = diffTime / (1000 * 60 * 60);
    const diffDays = Math.floor(diffHours / 24);

    switch (priority) {
      case 'P1': // Emergency: Booking opens 10 hours before appointment (midpoint of 8-12 hours)
        // Booking window opens at 10 hours before appointment
        // After that, can book anytime until appointment
        const bookingOpenHours = 10; // Consistent threshold within 8-12 hour range
        
        if (diffHours < 0) {
          return {
            isValid: false,
            error: 'Appointment time has passed'
          };
        }
        
        if (diffHours > bookingOpenHours) {
          return {
            isValid: false,
            error: `P1 (Emergency) booking opens ${bookingOpenHours} hours before appointment. Please wait until then.`
          };
        }
        
        // If within booking window (0 to 10 hours), booking is allowed
        break;

      case 'P2': // Urgent: Booking opens 48 hours before appointment
        // Booking window opens at 48 hours before appointment
        // After that, can book anytime until appointment
        const p2BookingOpenHours = 48;
        
        if (diffHours > p2BookingOpenHours) {
          return {
            isValid: false,
            error: `P2 (Urgent) booking opens 48 hours before appointment. Please wait until then.`
          };
        }
        
        // If within booking window (0 to 48 hours), booking is allowed
        break;

      case 'P3': // Routine care: Booking opens 2-3 months before appointment
      case 'P4': // Low priority: Booking opens 2-3 months before appointment
        // Booking window opens between 90 days (3 months) and 60 days (2 months) before appointment
        // After window opens, can book anytime until appointment
        const minAdvanceDays = 60; // 2 months - earliest booking allowed
        const maxAdvanceDays = 90; // 3 months - booking opens at this point
        
        if (diffDays > maxAdvanceDays) {
          return {
            isValid: false,
            error: `${priority} booking opens 3 months before appointment. Please wait until then.`
          };
        }
        
        // Once booking window opens (within 90 days), booking is allowed anytime until appointment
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
        return 'Emergency: Booking opens 10 hours before appointment';
      case 'P2':
        return 'Urgent: Booking opens 48 hours before appointment';
      case 'P3':
        return 'Routine Care: Booking opens 3 months before appointment';
      case 'P4':
        return 'Low Priority: Booking opens 3 months before appointment';
      default:
        return '';
    }
  }

  /**
   * Get minimum and maximum allowed dates for priority level (Railway-style)
   * Returns the booking window boundaries - when booking opens and closes
   */
  getAllowedDateRange(priority: string): { minDate: string; maxDate: string } {
    const now = new Date();
    const minDate = new Date(now);
    const maxDate = new Date(now);

    switch (priority) {
      case 'P1': // Emergency: Booking opens 10 hours before appointment
        // Minimum: Now (can book anytime after window opens)
        // Maximum: 10 hours from now (booking window opens)
        minDate.setHours(minDate.getHours()); // Now
        maxDate.setHours(maxDate.getHours() + 10); // 10 hours ahead
        break;

      case 'P2': // Urgent: Booking opens 48 hours before appointment
        // Minimum: Now (can book anytime after window opens)
        // Maximum: 48 hours from now (booking window opens)
        minDate.setHours(minDate.getHours()); // Now
        maxDate.setHours(maxDate.getHours() + 48); // 48 hours ahead
        break;

      case 'P3': // Routine Care: Booking opens 90 days before appointment
      case 'P4': // Low Priority: Booking opens 90 days before appointment
        // Minimum: Now (can book anytime after window opens)
        // Maximum: 90 days from now (booking window opens)
        minDate.setDate(minDate.getDate()); // Today
        maxDate.setDate(maxDate.getDate() + 90); // 3 months ahead
        break;

      default:
        minDate.setDate(minDate.getDate() + 1); // Tomorrow
        maxDate.setFullYear(maxDate.getFullYear() + 1); // 1 year
    }

    return {
      minDate: minDate.toISOString().split('T')[0],
      maxDate: maxDate.toISOString().split('T')[0]
    };
  }
}
