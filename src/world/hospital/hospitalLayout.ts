import type { HospitalRoomDef } from '../../types/world';

/**
 * Exact floor-plan room definitions for ALL THREE FLOORS of ST. JUDE GOVERNMENT HOSPITAL.
 * Every bay maps cleanly onto the U-shaped structural grid with zero overlaps:
 * - Central Block: X [-26, 26], Z [-16, -2]
 *   - Spine corridor: X [-19, 19], Z [-9.5, -6.5]
 *   - West stairwell: X [-26, -19], Z [-16, -9.5]
 *   - East stairwell: X [19, 26], Z [-16, -9.5]
 *   - Central elevator lobby & double shaft: X [-3.5, 3.5], Z [-16, -9.5]
 * - West Wing: X [-26, -12], Z [-2, 20] (corridor X [-20.5, -17.5])
 * - East Wing: X [12, 26], Z [-2, 20] (corridor X [17.5, 20.5])
 */
export const HOSPITAL_ROOMS: HospitalRoomDef[] = [
  // =========================================================
  // GROUND FLOOR (floor = 0, FFL y = 0.6)
  // =========================================================
  { id: 'gf_reception', name: 'Reception & Main Lobby', floor: 0, wing: 'central', kind: 'reception', minX: -12, maxX: 12, minZ: -6.5, maxZ: -2, decay: 1 },
  { id: 'gf_lab', name: 'Diagnostic Laboratory', floor: 0, wing: 'central', kind: 'laboratory', minX: -19, maxX: -11.5, minZ: -16, maxZ: -9.5, decay: 1 },
  { id: 'gf_pharmacy', name: 'Hospital Pharmacy', floor: 0, wing: 'central', kind: 'pharmacy', minX: -11.5, maxX: -3.5, minZ: -16, maxZ: -9.5, decay: 2 },
  { id: 'gf_elevator', name: 'Elevator Lobby (GF)', floor: 0, wing: 'central', kind: 'elevator_lobby', minX: -3.5, maxX: 3.5, minZ: -16, maxZ: -9.5, decay: 1 },
  { id: 'gf_xray', name: 'X-Ray Examination Room', floor: 0, wing: 'central', kind: 'xray', minX: 3.5, maxX: 11.5, minZ: -16, maxZ: -9.5, decay: 1 },
  { id: 'gf_xray_ctrl', name: 'X-Ray Control & Archive', floor: 0, wing: 'central', kind: 'xray_control', minX: 11.5, maxX: 19, minZ: -16, maxZ: -9.5, decay: 1 },

  // Ground Floor — West Wing (OP Consultation & Waiting Area)
  { id: 'gf_op1', name: 'OP Consultation Room 1', floor: 0, wing: 'west', kind: 'op_consult', minX: -26, maxX: -20.5, minZ: -6.5, maxZ: 2, decay: 1 },
  { id: 'gf_op2', name: 'OP Consultation Room 2', floor: 0, wing: 'west', kind: 'op_consult', minX: -26, maxX: -20.5, minZ: 2, maxZ: 11, decay: 1 },
  { id: 'gf_op3', name: 'OP Consultation Room 3', floor: 0, wing: 'west', kind: 'op_consult', minX: -26, maxX: -20.5, minZ: 11, maxZ: 20, decay: 2 },
  { id: 'gf_wait1', name: 'Waiting Area (North)', floor: 0, wing: 'west', kind: 'waiting', minX: -17.5, maxX: -12, minZ: -6.5, maxZ: 2, decay: 1 },
  { id: 'gf_west_court_access', name: 'Courtyard Vestibule (West)', floor: 0, wing: 'west', kind: 'waiting', minX: -17.5, maxX: -12, minZ: 2, maxZ: 11, decay: 1 },
  { id: 'gf_wait2', name: 'Waiting Area (South)', floor: 0, wing: 'west', kind: 'waiting', minX: -17.5, maxX: -12, minZ: 11, maxZ: 20, decay: 2 },

  // Ground Floor — East Wing (Emergency Department & Ambulance Connection)
  { id: 'gf_emer1', name: 'Emergency Trauma Bay 1', floor: 0, wing: 'east', kind: 'emergency', minX: 20.5, maxX: 26, minZ: -6.5, maxZ: 2, decay: 2 },
  { id: 'gf_emer_triage', name: 'Emergency Triage & Ambulance Bay', floor: 0, wing: 'east', kind: 'emergency', minX: 20.5, maxX: 26, minZ: 2, maxZ: 11, decay: 1 },
  { id: 'gf_east_side_vest', name: 'Emergency Storage & East Exit', floor: 0, wing: 'east', kind: 'side_vestibule', minX: 20.5, maxX: 26, minZ: 11, maxZ: 20, decay: 1 },
  { id: 'gf_emer2', name: 'Emergency Treatment Bay 2', floor: 0, wing: 'east', kind: 'emergency', minX: 12, maxX: 17.5, minZ: -6.5, maxZ: 2, decay: 2 },
  { id: 'gf_east_court_access', name: 'Courtyard Access (Emergency)', floor: 0, wing: 'east', kind: 'waiting', minX: 12, maxX: 17.5, minZ: 2, maxZ: 11, decay: 1 },
  { id: 'gf_emer_obs', name: 'Emergency Observation Ward', floor: 0, wing: 'east', kind: 'emergency', minX: 12, maxX: 17.5, minZ: 11, maxZ: 20, decay: 2 },

  // =========================================================
  // FIRST FLOOR (floor = 1, FFL y = 4.6)
  // =========================================================
  { id: 'ff_nurse', name: 'Central Nurse Station', floor: 1, wing: 'central', kind: 'nurse_station', minX: -12, maxX: 12, minZ: -6.5, maxZ: -2, decay: 1 },
  { id: 'ff_doc1', name: 'Doctor Room 1', floor: 1, wing: 'central', kind: 'doctor_room', minX: -19, maxX: -11.5, minZ: -16, maxZ: -9.5, decay: 1 },
  { id: 'ff_doc2', name: 'Doctor Room 2', floor: 1, wing: 'central', kind: 'doctor_room', minX: -11.5, maxX: -3.5, minZ: -16, maxZ: -9.5, decay: 0 },
  { id: 'ff_elevator', name: 'Elevator Lobby (1F)', floor: 1, wing: 'central', kind: 'elevator_lobby', minX: -3.5, maxX: 3.5, minZ: -16, maxZ: -9.5, decay: 1 },
  { id: 'ff_med_store', name: 'Medical Storage', floor: 1, wing: 'central', kind: 'medical_storage', minX: 3.5, maxX: 11.5, minZ: -16, maxZ: -9.5, decay: 2 },
  { id: 'ff_bath_central', name: 'Central Bathroom (1F)', floor: 1, wing: 'central', kind: 'bathroom', minX: 11.5, maxX: 19, minZ: -16, maxZ: -9.5, decay: 2 },

  // First Floor — West Wing (General Wards & Patient Bath)
  { id: 'ff_ward_a', name: 'General Ward A', floor: 1, wing: 'west', kind: 'general_ward', minX: -26, maxX: -20.5, minZ: -6.5, maxZ: 2, decay: 1 },
  { id: 'ff_ward_b', name: 'General Ward B', floor: 1, wing: 'west', kind: 'general_ward', minX: -26, maxX: -20.5, minZ: 2, maxZ: 11, decay: 2 },
  { id: 'ff_bath_w', name: 'Patient Bathroom (West)', floor: 1, wing: 'west', kind: 'bathroom', minX: -26, maxX: -20.5, minZ: 11, maxZ: 20, decay: 2 },
  { id: 'ff_ward_c', name: 'General Ward C', floor: 1, wing: 'west', kind: 'general_ward', minX: -17.5, maxX: -12, minZ: -6.5, maxZ: 2, decay: 1 },
  { id: 'ff_ward_d', name: 'General Ward D', floor: 1, wing: 'west', kind: 'general_ward', minX: -17.5, maxX: -12, minZ: 2, maxZ: 11, decay: 1 },
  { id: 'ff_priv_101', name: 'Private Patient Room 101', floor: 1, wing: 'west', kind: 'private_room', minX: -17.5, maxX: -12, minZ: 11, maxZ: 20, decay: 0 },

  // First Floor — East Wing (Private Patient Rooms, Doctor Office, Supply, Bath)
  { id: 'ff_priv_102', name: 'Private Patient Room 102', floor: 1, wing: 'east', kind: 'private_room', minX: 20.5, maxX: 26, minZ: -6.5, maxZ: 2, decay: 1 },
  { id: 'ff_priv_103', name: 'Private Patient Room 103', floor: 1, wing: 'east', kind: 'private_room', minX: 20.5, maxX: 26, minZ: 2, maxZ: 11, decay: 2 },
  { id: 'ff_priv_104', name: 'Private Patient Room 104', floor: 1, wing: 'east', kind: 'private_room', minX: 20.5, maxX: 26, minZ: 11, maxZ: 20, decay: 1 },
  { id: 'ff_med_store_e', name: 'Medical Supply Room (East)', floor: 1, wing: 'east', kind: 'medical_storage', minX: 12, maxX: 17.5, minZ: -6.5, maxZ: 2, decay: 1 },
  { id: 'ff_doc3', name: 'Doctor Room 3', floor: 1, wing: 'east', kind: 'doctor_room', minX: 12, maxX: 17.5, minZ: 2, maxZ: 11, decay: 0 },
  { id: 'ff_bath_e', name: 'Patient Bathroom (East)', floor: 1, wing: 'east', kind: 'bathroom', minX: 12, maxX: 17.5, minZ: 11, maxZ: 20, decay: 2 },

  // =========================================================
  // SECOND FLOOR (floor = 2, FFL y = 8.6)
  // =========================================================
  { id: 'sf_staff_lounge', name: 'Staff Lounge & Locker Room', floor: 2, wing: 'central', kind: 'staff_room', minX: -12, maxX: 12, minZ: -6.5, maxZ: -2, decay: 1 },
  { id: 'sf_equip1', name: 'Equipment Room 1', floor: 2, wing: 'central', kind: 'equipment_room', minX: -19, maxX: -11.5, minZ: -16, maxZ: -9.5, decay: 2 },
  { id: 'sf_restricted1', name: 'Restricted — Biohazard Archive', floor: 2, wing: 'central', kind: 'restricted', minX: -11.5, maxX: -3.5, minZ: -16, maxZ: -9.5, decay: 2 },
  { id: 'sf_elevator', name: 'Elevator Lobby (2F)', floor: 2, wing: 'central', kind: 'elevator_lobby', minX: -3.5, maxX: 3.5, minZ: -16, maxZ: -9.5, decay: 2 },
  { id: 'sf_restricted2', name: 'Restricted — Power & Control', floor: 2, wing: 'central', kind: 'restricted', minX: 3.5, maxX: 11.5, minZ: -16, maxZ: -9.5, decay: 2 },
  { id: 'sf_equip2', name: 'Equipment Room 2', floor: 2, wing: 'central', kind: 'equipment_room', minX: 11.5, maxX: 19, minZ: -16, maxZ: -9.5, decay: 1 },

  // Second Floor — West Wing (ICU & Recovery)
  { id: 'sf_icu_a', name: 'ICU Ward A', floor: 2, wing: 'west', kind: 'icu', minX: -26, maxX: -20.5, minZ: -6.5, maxZ: 2, decay: 2 },
  { id: 'sf_icu_b', name: 'ICU Ward B', floor: 2, wing: 'west', kind: 'icu', minX: -26, maxX: -20.5, minZ: 2, maxZ: 11, decay: 1 },
  { id: 'sf_recov1', name: 'Recovery Room 1', floor: 2, wing: 'west', kind: 'recovery', minX: -26, maxX: -20.5, minZ: 11, maxZ: 20, decay: 1 },
  { id: 'sf_icu_ctrl', name: 'ICU Monitoring Desk', floor: 2, wing: 'west', kind: 'icu_control', minX: -17.5, maxX: -12, minZ: -6.5, maxZ: 2, decay: 1 },
  { id: 'sf_recov2', name: 'Recovery Room 2', floor: 2, wing: 'west', kind: 'recovery', minX: -17.5, maxX: -12, minZ: 2, maxZ: 11, decay: 2 },
  { id: 'sf_staff_break', name: 'Staff Break Room', floor: 2, wing: 'west', kind: 'staff_room', minX: -17.5, maxX: -12, minZ: 11, maxZ: 20, decay: 1 },

  // Second Floor — East Wing (Operating Theatres, Sterilization, Recovery, Restricted, Lockers)
  { id: 'sf_ot1', name: 'Operating Theatre 1', floor: 2, wing: 'east', kind: 'operating_theatre', minX: 20.5, maxX: 26, minZ: -6.5, maxZ: 2, decay: 2 },
  { id: 'sf_ot2', name: 'Operating Theatre 2', floor: 2, wing: 'east', kind: 'operating_theatre', minX: 20.5, maxX: 26, minZ: 2, maxZ: 11, decay: 1 },
  { id: 'sf_steril', name: 'Sterilization & Instrument Room', floor: 2, wing: 'east', kind: 'sterilization', minX: 20.5, maxX: 26, minZ: 11, maxZ: 20, decay: 1 },
  { id: 'sf_recov3', name: 'Post-Op Recovery Room 3', floor: 2, wing: 'east', kind: 'recovery', minX: 12, maxX: 17.5, minZ: -6.5, maxZ: 2, decay: 1 },
  { id: 'sf_restricted3', name: 'Restricted — Quarantine Airlock', floor: 2, wing: 'east', kind: 'restricted', minX: 12, maxX: 17.5, minZ: 2, maxZ: 11, decay: 2 },
  { id: 'sf_lockers', name: 'Staff Locker Room', floor: 2, wing: 'east', kind: 'locker_room', minX: 12, maxX: 17.5, minZ: 11, maxZ: 20, decay: 1 },
];
