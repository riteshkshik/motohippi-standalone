// Built-in insurance form dropdown options. The live options come from the backend
// (GET /api/insurance/form-options, edited in the admin panel); these are only used
// when that request fails, so the form never shows empty dropdowns.

export interface InsuranceFormOptions {
  requirements: string[];
  kmsOptions: string[];
  preferredTimes: string[];
  purchaseYears: string[];
  /** Manufacturer -> models */
  car: Record<string, string[]>;
  bike: Record<string, string[]>;
  version?: number;
}

const insuranceRequirements = [
  'New Insurance',
  'Renew Insurance',
];

// ─── Car Dataset (Manufacturer -> Models) ────────────────────────────────────
const carDataset: Record<string, string[]> = {
  'Maruti Suzuki': ['Alto 800', 'Alto K10', 'S-Presso', 'Celerio', 'Wagon R', 'Swift', 'Dzire', 'Baleno', 'Fronx', 'Brezza', 'Ertiga', 'XL6', 'Grand Vitara', 'Jimny', 'Ignis', 'Ciaz', 'Invicto', 'Eeco', 'S-Cross'],
  'Hyundai': ['Santro', 'Grand i10 Nios', 'i20', 'i20 N Line', 'Aura', 'Exter', 'Venue', 'Venue N Line', 'Creta', 'Creta Electric', 'Alcazar', 'Tucson', 'Ioniq 5', 'Verna', 'Kona Electric', 'Elantra'],
  'Tata': ['Tiago', 'Tiago EV', 'Tigor', 'Tigor EV', 'Altroz', 'Altroz Racer', 'Punch', 'Punch EV', 'Nexon', 'Nexon EV', 'Curvv', 'Curvv EV', 'Harrier', 'Harrier EV', 'Safari', 'Sierra'],
  'Mahindra': ['Bolero', 'Bolero Neo', 'Thar', 'Thar Roxx', 'Scorpio', 'Scorpio N', 'XUV 3XO', 'XUV400', 'XUV700', 'XUV 500', 'Marazzo', 'BE 6', 'XEV 9e', 'XEV 9S', 'e2o', 'eVerito'],
  'Toyota': ['Glanza', 'Urban Cruiser Taisor', 'Urban Cruiser Hyryder', 'Rumion', 'Innova Crysta', 'Innova Hycross', 'Fortuner', 'Fortuner Legender', 'Hilux', 'Camry', 'Vellfire', 'Land Cruiser 300'],
  'Kia': ['Sonet', 'Seltos', 'Carens', 'Carens Clavis', 'Carnival', 'EV6', 'EV9', 'Sorento'],
  'Honda': ['Brio', 'Amaze', 'Jazz', 'City', 'City e:HEV', 'WR-V', 'Elevate', 'Civic', 'CR-V'],
  'MG': ['Comet EV', 'Windsor EV', 'Astor', 'Hector', 'Hector Plus', 'Gloster', 'ZS EV', 'M9', 'Majestor'],
  'Renault': ['Kwid', 'Triber', 'Kiger', 'Duster', 'Captur', 'Lodgy'],
  'Nissan': ['Magnite', 'Kicks', 'Terrano', 'Sunny', 'Micra', 'X-Trail'],
  'Volkswagen': ['Polo', 'Virtus', 'Taigun', 'T-Roc', 'Tiguan', 'Vento', 'Ameo'],
  'Skoda': ['Kylaq', 'Kushaq', 'Slavia', 'Kodiaq', 'Superb', 'Rapid', 'Octavia', 'Karoq'],
  'Jeep': ['Compass', 'Meridian', 'Wrangler', 'Grand Cherokee', 'Avenger'],
  'Citroen': ['C3', 'C3 Aircross', 'C3 Aircross X', 'Basalt', 'eC3', 'C5 Aircross'],
  'Isuzu': ['D-Max', 'V-Cross', 'MU-X', 'Hi-Lander'],
  'Force Motors': ['Gurkha', 'Gurkha 5 Door', 'Trax Cruiser', 'Urbania'],
  'BYD': ['Atto 3', 'e6', 'Seal', 'Seal U', 'Sealion 7', 'Sealion 6'],
  'VinFast': ['VF 6', 'VF 7', 'VF 8', 'VF 9'],
  'Maruti Suzuki (Nexa)': ['Ignis', 'Baleno', 'Fronx', 'Grand Vitara', 'XL6', 'Invicto', 'S-Cross'],
  'BMW': ['2 Series Gran Coupe', '3 Series', '5 Series', '7 Series', 'X1', 'X3', 'X4', 'X5', 'X6', 'X7', 'XM', 'i4', 'i5', 'i7', 'iX', 'iX1', 'iX3'],
  'Mercedes-Benz': ['A-Class Limousine', 'C-Class', 'E-Class', 'S-Class', 'GLA', 'GLB', 'GLC', 'GLE', 'GLS', 'EQS', 'EQE', 'AMG GT', 'Maybach GLS', 'Maybach S-Class'],
  'Audi': ['A4', 'A6', 'A8 L', 'Q3', 'Q5', 'Q7', 'Q8', 'Q3 Sportback', 'Q8 e-tron', 'e-tron GT', 'RS5', 'RS Q8'],
  'Volvo': ['XC40', 'XC40 Recharge', 'XC60', 'XC90', 'S90', 'C40 Recharge', 'EX30', 'EX40', 'EC40', 'EX90'],
  'Lexus': ['ES', 'NX', 'RX', 'LX', 'LM', 'LC 500h', 'LS'],
  'Jaguar': ['XE', 'XF', 'F-Pace', 'F-Type', 'I-Pace', 'F-Pace SVR'],
  'Land Rover': ['Range Rover Evoque', 'Discovery Sport', 'Defender', 'Discovery', 'Range Rover Velar', 'Range Rover Sport', 'Range Rover'],
  'Porsche': ['Macan', 'Macan Electric', 'Cayenne', 'Cayenne Coupe', 'Panamera', 'Taycan', '911', '718 Cayman', '718 Boxster'],
  'Mini': ['Cooper 3 Door', 'Cooper 5 Door', 'Cooper S', 'Countryman', 'Countryman Electric', 'Clubman', 'Convertible'],
  'Fiat': ['Punto', 'Linea', 'Avventura', 'Urban Cross'],
  'Ford': ['Figo', 'Aspire', 'Freestyle', 'EcoSport', 'Endeavour', 'Ikon', 'Fiesta', 'Mustang'],
  'Chevrolet': ['Beat', 'Spark', 'Sail', 'Sail U-VA', 'Cruze', 'Enjoy', 'Captiva', 'Trailblazer'],
  'Mitsubishi': ['Pajero Sport', 'Outlander', 'Pajero'],
  'Hindustan Motors': ['Ambassador', 'Contessa'],
  'Premier': ['Padmini', 'Rio'],
  'Daewoo': ['Matiz', 'Cielo'],
  'Opel': ['Astra', 'Corsa', 'Vectra'],
};

// ─── Bike Dataset (Manufacturer -> Models) ────────────────────────────────────
const bikeDataset: Record<string, string[]> = {
  'Hero MotoCorp': ['Splendor Plus', 'Splendor Plus XTEC', 'HF Deluxe', 'HF 100', 'Passion XTEC', 'Glamour', 'Glamour Xtec', 'Super Splendor', 'Super Splendor XTEC', 'Xtreme 125R', 'Xtreme 160R', 'Xtreme 250R', 'Xpulse 200', 'Xpulse 210', 'Xpulse 200 4V', 'Karizma XMR', 'Mavrick 440', 'Destini 125', 'Destini Prime', 'Pleasure Plus', 'Pleasure Plus XTEC', 'Xoom', 'Maestro Edge', 'Vida VX2', 'Vida V2'],
  'Honda': ['Shine 100', 'Shine 125', 'SP 125', 'SP 160', 'Unicorn', 'Livo', 'Hornet 2.0', 'CB200X', 'NX500', 'CB350', 'Hness CB350', 'CB350RS', 'CB300F', 'CB300R', 'Rebel 300', 'ADV 160', 'Activa 6G', 'Activa 125', 'Activa 110', 'Dio', 'Dio 125', 'Grazia', 'Activa e', 'QC1', 'Gold Wing'],
  'TVS': ['Sport', 'Radeon', 'Star City Plus', 'Raider', 'Apache RTR 160', 'Apache RTR 160 4V', 'Apache RTR 180', 'Apache RTR 200 4V', 'Apache RR 310', 'Ronin', 'Racing RTR 310', 'Jupiter', 'Jupiter 125', 'Jupiter 110', 'Ntorq 125', 'NTorq 150', 'iQube', 'iQube S', 'iQube ST', 'XL100'],
  'Bajaj': ['Platina 100', 'Platina 110', 'CT 100', 'CT 110', 'Pulsar 125', 'Pulsar 150', 'Pulsar N150', 'Pulsar N160', 'Pulsar NS160', 'Pulsar NS200', 'Pulsar NS400Z', 'Pulsar RS200', 'Pulsar 220F', 'Dominar 250', 'Dominar 400', 'Avenger 160 Street', 'Avenger 220 Cruise', 'Chetak', 'Chetak Premium', 'Chetak 3501', 'Chetak 3502'],
  'Royal Enfield': ['Hunter 350', 'Classic 350', 'Bullet 350', 'Meteor 350', 'Goan Classic 350', 'Guerrilla 450', 'Himalayan 450', 'Scram 411', 'Scram 440', 'Interceptor 650', 'Continental GT 650', 'Super Meteor 650', 'Shotgun 650', 'Classic 650', 'Bullet 650', 'Himalayan 440', 'Thunderbird 350', 'Thunderbird 500', 'Classic 500', 'Electra 350', 'Continental GT 535'],
  'Yamaha': ['FZ-FI', 'FZS-FI', 'FZ-X', 'MT-15', 'R15 V4', 'R15S', 'R3', 'R7', 'YZF-R2', 'Aerox 155', 'Fascino 125', 'RayZR 125', 'RayZR 125 Fi Hybrid', 'NMax 155'],
  'Suzuki': ['Access 125', 'Avenis 125', 'Burgman Street', 'Burgman Street EX', 'Gixxer', 'Gixxer SF', 'Gixxer 250', 'Gixxer SF 250', 'V-Strom SX', 'Hayabusa', 'GSX-8R', 'e-Access'],
  'KTM': ['125 Duke', '200 Duke', '250 Duke', '390 Duke', '790 Duke', '890 Duke R', '250 Adventure', '390 Adventure', '390 Adventure X', '1290 Super Adventure', 'RC 125', 'RC 200', 'RC 390'],
  'Husqvarna': ['Svartpilen 125', 'Svartpilen 250', 'Vitpilen 250', 'Svartpilen 401', 'Vitpilen 401'],
  'BMW Motorrad': ['G 310 R', 'G 310 GS', 'G 310 RR', 'F 310 GS', 'F 900 GS', 'F 900 XR', 'R 1300 GS', 'R 1300 GS Adventure', 'R 12', 'R 18', 'S 1000 RR', 'S 1000 R', 'M 1000 RR', 'M 1000 R'],
  'Triumph': ['Speed 400', 'Scrambler 400 X', 'Scrambler 400 XC', 'Speed T4', 'Speed Twin 900', 'Trident 660', 'Tiger Sport 660', 'Tiger 900', 'Tiger 1200', 'Street Triple', 'Daytona 660', 'Rocket 3'],
  'Kawasaki': ['Ninja 300', 'Ninja 400', 'Ninja 500', 'Ninja 650', 'Ninja ZX-4R', 'Ninja ZX-6R', 'Ninja ZX-10R', 'Ninja H2', 'Z650', 'Z900', 'Z H2', 'Versys 650', 'Versys 1000', 'W175', 'Eliminator 450'],
  'Harley-Davidson': ['X440', 'Sportster S', 'Nightster', 'Fat Bob', 'Fat Boy', 'Low Rider S', 'Street Glide', 'Road Glide', 'Pan America 1250', 'Iron 883', 'Forty Eight'],
  'Jawa': ['Jawa 42', '42 Bobber', 'Perak', 'Jawa 350', '42 FJ', 'Jawa Standard'],
  'Yezdi': ['Roadster', 'Scrambler', 'Adventure', 'Roadster 334', 'Scrambler 334'],
  'Aprilia': ['SR 125', 'SR 160', 'SXR 125', 'SXR 160', 'SXR 175', 'RS 457', 'Tuono 457', 'RS 660', 'Tuareg 660'],
  'Ducati': ['Panigale V2', 'Panigale V4', 'Monster', 'Multistrada V2', 'Multistrada V4', 'Streetfighter V2', 'Streetfighter V4', 'Diavel V4', 'Scrambler Icon', 'Scrambler 1100'],
  'Indian Motorcycle': ['Scout', 'Scout Bobber', 'Chief', 'Chief Bobber Dark Horse', 'Super Chief', 'FTR', 'Pursuit', 'Challenger'],
  'Benelli': ['Leoncino 250', 'Leoncino 500', 'TRK 251', 'TRK 502', 'TRK 502X', '302S', '502C'],
  'Keeway': ['K-Light 250V', 'V302C', 'Vieste 300', 'Sixties 300', 'SR250'],
  'QJ Motor': ['SRC 250', 'SRK 400', 'SRV 300', 'SRV 550', 'SRT 550'],
  'Zontes': ['350R', '350T', '350X', 'GK350', '350D', 'ZT125'],
  'Revolt': ['RV400', 'RV1', 'RV1+'],
  'Ola Electric': ['S1 Pro', 'S1 Air', 'S1 X', 'S1 X+', 'S1 Z', 'Roadster X'],
  'Ather': ['450X', '450S', '450 Apex', 'Rizta', 'Rizta S', '450 Plus'],
  'Vida': ['V1 Pro', 'V1 Plus', 'VX2'],
  'Ultraviolette': ['F77', 'F77 Mach 2', 'F77 SuperStreet', 'Tesseract'],
  'Oben Electric': ['Rorr', 'Rorr EZ'],
  'Pure EV': ['Epluto 7G', 'Etryst 350', 'Epluto', 'Etrance Neo'],
  'Okinawa': ['PraisePro', 'Ridge+', 'R30', 'Okhi90', 'iPraise+', 'Lite'],
  'Komaki': ['Ranger', 'Flare', 'XGT VP', 'SE'],
  'Ampere': ['Magnus EX', 'Nexus', 'Primus', 'Zeal EX', 'Reo'],
  'BGauss': ['RUV 350', 'RUV 400', 'D15', 'C12'],
  'Bounce Infinity': ['E1', 'E1+'],
  'Joy e-bike': ['Wolf', 'Gen Next Nanu', 'Glob', 'Monster'],
  'Odysse': ['Racer', 'Vader', 'Evoqis', 'Hawk'],
  'Simple Energy': ['One', 'Dot One', 'Wave'],
  'Matter': ['Aera'],
  'Hop Electric': ['Leo', 'OxO', 'Pli'],
  'Vespa / Piaggio': ['VXL 125', 'VXL 150', 'S 125', 'S 150', 'ZX 125', 'SXL 125', 'SXL 150'],
};

const kmsOptions = [
  '< 5,000 km',
  '5,000 - 10,000 km',
  '10,000 - 20,000 km',
  '20,000 - 40,000 km',
  '40,000+ km',
];

const preferredTimeOptions = [
  'Morning (9:00 AM - 12:00 PM)',
  'Afternoon (12:00 PM - 4:00 PM)',
  'Evening (4:00 PM - 8:00 PM)',
  'Anytime',
];


export const DEFAULT_INSURANCE_FORM_OPTIONS: InsuranceFormOptions = {
  requirements: insuranceRequirements,
  kmsOptions,
  preferredTimes: preferredTimeOptions,
  purchaseYears: Array.from({ length: 20 }, (_, i) => String(new Date().getFullYear() - i)),
  car: carDataset,
  bike: bikeDataset,
};
