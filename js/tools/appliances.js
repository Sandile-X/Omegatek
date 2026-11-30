/**
 * Typical South African household appliance loads (watts) used as starting
 * points. Real values vary — users can edit every number.
 *  surge: multiplier for start-up current (motors/compressors)
 */
export const APPLIANCES = [
    { name: 'Wi-Fi router / fibre ONT', watts: 15, surge: 1, hours: 4, essential: true },
    { name: 'LED light (each)', watts: 9, surge: 1, hours: 4, qty: 4, essential: true },
    { name: 'TV (LED, 43–55")', watts: 90, surge: 1, hours: 3, essential: true },
    { name: 'DStv / decoder', watts: 25, surge: 1, hours: 3, essential: true },
    { name: 'Laptop charging', watts: 65, surge: 1, hours: 3, essential: true },
    { name: 'Phone charging (each)', watts: 10, surge: 1, hours: 2, qty: 2, essential: true },
    { name: 'Fridge / freezer', watts: 150, surge: 3, hours: 4, essential: true },
    { name: 'Gate motor (standby + opening)', watts: 60, surge: 4, hours: 4 },
    { name: 'Alarm system / CCTV', watts: 30, surge: 1, hours: 4 },
    { name: 'Desktop PC + monitor', watts: 250, surge: 1, hours: 3 },
    { name: 'Gaming console', watts: 180, surge: 1, hours: 2 },
    { name: 'Microwave', watts: 1100, surge: 1.5, hours: 0.2 },
    { name: 'Kettle', watts: 2000, surge: 1, hours: 0.15 },
    { name: 'Hair dryer', watts: 1800, surge: 1, hours: 0.2 },
    { name: 'Washing machine', watts: 500, surge: 3, hours: 1 },
    { name: 'Geyser (150 L)', watts: 3000, surge: 1, hours: 2 },
    { name: 'Pool pump (0.75 kW)', watts: 750, surge: 3, hours: 4 },
];
