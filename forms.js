export const forms = {};
function group(id, name, icon, color, desc, modes) {
  forms[id] = [name, icon, color, desc, modes];
}
const { PI: π, sqrt, hypot, pow, log } = Math;
group(
  "geometry",
  "Geometry Calculator",
  "shapes",
  "orange",
  "Find areas, perimeters and volumes from shape dimensions.",
  {
    Circle: [
      "Radius",
      (r) => ({ Area: π * r * r, Circumference: 2 * π * r, Diameter: 2 * r }),
    ],
    Rectangle: [
      "Width,Height",
      (a, b) => ({
        Area: a * b,
        Perimeter: 2 * (a + b),
        Diagonal: hypot(a, b),
      }),
    ],
    Square: [
      "Side",
      (a) => ({ Area: a * a, Perimeter: 4 * a, Diagonal: a * sqrt(2) }),
    ],
    Triangle: [
      "Side A,Side B,Side C",
      (a, b, c) => {
        let s = (a + b + c) / 2;
        return {
          Area: sqrt(s * (s - a) * (s - b) * (s - c)),
          Perimeter: s * 2,
        };
      },
    ],
    Pythagoras: [
      "Leg A,Leg B",
      (a, b) => ({ Hypotenuse: hypot(a, b), Area: (a * b) / 2 }),
    ],
    Trapezoid: [
      "Parallel A,Parallel B,Height",
      (a, b, h) => ({ Area: ((a + b) * h) / 2 }),
    ],
    "Regular polygon": [
      "Sides=6,Side length",
      (n, a) => ({ Area: (n * a * a) / 4 / Math.tan(π / n), Perimeter: n * a }),
    ],
    Ellipse: ["Radius X,Radius Y", (a, b) => ({ Area: π * a * b })],
    Sphere: [
      "Radius",
      (r) => ({ Volume: (4 * π * r ** 3) / 3, Surface: 4 * π * r * r }),
    ],
    Cube: ["Side", (a) => ({ Volume: a ** 3, Surface: 6 * a * a })],
    Cuboid: [
      "Length,Width,Height",
      (a, b, c) => ({
        Volume: a * b * c,
        Surface: 2 * (a * b + b * c + a * c),
      }),
    ],
    Cylinder: [
      "Radius,Height",
      (r, h) => ({ Volume: π * r * r * h, Surface: 2 * π * r * (h + r) }),
    ],
    Cone: [
      "Radius,Height",
      (r, h) => ({
        Volume: (π * r * r * h) / 3,
        Surface: π * r * (r + hypot(r, h)),
      }),
    ],
    "Arc length": [
      "Radius,Angle °=90",
      (r, a) => ({
        Length: (π * r * a) / 180,
        "Sector area": (π * r * r * a) / 360,
      }),
    ],
    Coordinates: [
      "X1=0,Y1=0,X2=3,Y2=4",
      (x, y, a, b) => ({
        Distance: hypot(x - a, y - b),
        Slope: (b - y) / (a - x),
        "Midpoint X": (a + x) / 2,
        "Midpoint Y": (b + y) / 2,
      }),
    ],
  },
);
function loan(p, r, m) {
  r /= 1200;
  let e = r ? (p * r) / (1 - (1 + r) ** -m) : p / m;
  return { Monthly: e, Total: e * m, Interest: e * m - p };
}
group(
  "loan",
  "Loans & EMI",
  "landmark",
  "blue",
  "Estimate fixed monthly payments and compare two loan offers.",
  {
    EMI: ["Principal=100000,Annual %=8,Months=24", loan],
    Mortgage: [
      "Price=5000000,Down payment=500000,Annual %=8,Years=20",
      (p, d, r, y) => loan(p - d, r, y * 12),
    ],
    Compare: [
      "Principal=100000,Months=24,Rate A %=8,Rate B %=9",
      (p, m, a, b) => ({
        "Monthly A": loan(p, a, m).Monthly,
        "Monthly B": loan(p, b, m).Monthly,
        "Total difference": loan(p, b, m).Total - loan(p, a, m).Total,
      }),
    ],
  },
);
function invest(p, r, y, n = 1) {
  let a = p * (1 + r / 100 / n) ** (n * y);
  return { Balance: a, Gain: a - p };
}
function sip(p, r, y) {
  let i = r / 1200,
    a = i ? ((p * ((1 + i) ** (y * 12) - 1)) / i) * (1 + i) : p * y * 12;
  return { Balance: a, Deposits: p * y * 12, Gain: a - p * y * 12 };
}
group(
  "investment",
  "Investment Calculator",
  "trending-up",
  "green",
  "Model savings and returns with rates you supply.",
  {
    SIP: ["Monthly deposit=5000,Annual %=10,Years=10", sip],
    RD: ["Monthly deposit=1000,Annual %=6,Years=5", sip],
    SWP: [
      "Initial=100000,Monthly withdrawal=1000,Annual %=6,Years=5",
      (p, w, r, y) => ({
        Balance: invest(p, r, y, 12).Balance - sip(w, r, y).Balance,
      }),
    ],
    FD: ["Principal=10000,Annual %=6,Years=5,Periods per year=4", invest],
    "Compound interest": [
      "Principal=10000,Annual %=8,Years=5,Periods per year=12",
      invest,
    ],
    "Simple interest": [
      "Principal=10000,Annual %=8,Years=5",
      (p, r, y) => ({
        Interest: (p * r * y) / 100,
        Total: p * (1 + (r * y) / 100),
      }),
    ],
    "CAGR & ROI": [
      "Initial=1000,Final=1500,Years=3",
      (a, b, y) => ({
        "CAGR %": ((b / a) ** (1 / y) - 1) * 100,
        "ROI %": (b / a - 1) * 100,
      }),
    ],
    Inflation: ["Today=1000,Inflation %=5,Years=10", invest],
    "Savings goal": [
      "Target=100000,Current=5000,Months=12",
      (a, b, m) => ({ "Monthly saving without interest": (a - b) / m }),
    ],
  },
);
function tax(a, r) {
  return {
    "Tax on net": (a * r) / 100,
    "Total if input is net": a * (1 + r / 100),
    "Net if input includes tax": a / (1 + r / 100),
  };
}
group(
  "pricing",
  "Tax & Pricing",
  "tags",
  "orange",
  "Calculate taxes, margins, discounts and unit costs.",
  {
    GST: ["Amount=1000,Rate %=18", tax],
    VAT: ["Amount=100,Rate %=5", tax],
    "Sales tax": ["Amount=100,Rate %=8", tax],
    Discount: [
      "Price=500,Discount %=15,Extra %=0",
      (a, r, b) => ({
        Final: a * (1 - r / 100) * (1 - b / 100),
        Saved: a - a * (1 - r / 100) * (1 - b / 100),
      }),
    ],
    "Profit & loss": [
      "Cost=80,Sale price=100",
      (c, s) => ({
        Profit: s - c,
        "Markup %": (100 * (s - c)) / c,
        "Margin %": (100 * (s - c)) / s,
      }),
    ],
    "Break even": [
      "Fixed cost=5000,Price=100,Variable cost=70",
      (f, p, c) => ({
        "Units needed": p > c ? Math.ceil(f / (p - c)) : "No break-even",
      }),
    ],
    "Unit price": [
      "Cost A=100,Quantity A=5,Cost B=110,Quantity B=6",
      (a, b, c, d) => ({ "A per unit": a / b, "B per unit": c / d }),
    ],
  },
);
group(
  "split",
  "Bill Splitter",
  "users",
  "pink",
  "Share meals, tips, rent and travel expenses.",
  {
    Equal: [
      "Bill=1200,People=4,Tip %=10",
      (a, n, r) => ({
        Total: a * (1 + r / 100),
        "Per person": (a * (1 + r / 100)) / n,
      }),
    ],
    Weighted: [
      "Total=1200,Share A=1,Share B=2,Share C=3",
      (t, a, b, c) => ({
        A: (t * a) / (a + b + c),
        B: (t * b) / (a + b + c),
        C: (t * c) / (a + b + c),
      }),
    ],
    Settlement: [
      "Paid A=200,Paid B=400,Paid C=600",
      (a, b, c) => ({
        "A receives (+) or owes (−)": a - (a + b + c) / 3,
        B: b - (a + b + c) / 3,
        C: c - (a + b + c) / 3,
      }),
    ],
  },
);
group(
  "salary",
  "Earnings Calculator",
  "wallet",
  "purple",
  "Compare salary, hourly rates and freelance work.",
  {
    Salary: [
      "Annual=600000,Weeks=52,Hours per week=40",
      (a, w, h) => ({ Monthly: a / 12, Weekly: a / w, Hourly: a / w / h }),
    ],
    Overtime: [
      "Hourly=20,Hours=40,Extra hours=5,Multiplier=1.5",
      (r, h, e, m) => ({ Pay: r * (h + e * m) }),
    ],
    Freelance: [
      "Target income=50000,Expenses=5000,Billable hours=100",
      (a, b, h) => ({ Rate: (a + b) / h }),
    ],
  },
);
group(
  "academic",
  "Academic Calculator",
  "graduation-cap",
  "blue",
  "Calculate attendance, grades, GPA and required marks.",
  {
    Attendance: [
      "Attended=42,Total=60,Target %=75",
      (a, b, t) => ({
        "Current %": (100 * a) / b,
        "Classes needed":
          a / b >= t / 100
            ? 0
            : t >= 100
              ? "Unreachable"
              : Math.ceil((b * t - 100 * a) / (100 - t)),
        "Can miss": Math.max(0, Math.floor((100 * a) / t - b)),
      }),
    ],
    Marks: [
      "Obtained=450,Maximum=500",
      (a, b) => ({ "Score %": (a / b) * 100 }),
    ],
    "GPA & SGPA": [
      "Points A=9,Credits A=4,Points B=8,Credits B=3,Points C=7,Credits C=4",
      (a, b, c, d, e, f) => ({ GPA: (a * b + c * d + e * f) / (b + d + f) }),
    ],
    CGPA: [
      "CGPA=8,Institution multiplier=9.5",
      (a, b) => ({ "Percentage using supplied multiplier": a * b }),
    ],
    "Final exam": [
      "Current %=80,Target %=85,Exam weight %=40",
      (a, b, w) => ({ "Required %": (100 * b - a * (100 - w)) / w }),
    ],
  },
);
group(
  "fitness",
  "Fitness Calculator",
  "activity",
  "red",
  "Estimate body measurements, running pace and training volume.",
  {
    BMI: [
      "Weight kg=70,Height cm=175",
      (w, h) => ({ BMI: w / (h / 100) ** 2 }),
    ],
    "Waist ratio": [
      "Waist cm=80,Height cm=175,Hip cm=96",
      (w, h, c) => ({ "Waist / height": w / h, "Waist / hip": w / c }),
    ],
    "BMR & TDEE": [
      "Weight kg=70,Height cm=175,Age=30,Equation offset (5 or −161)=5,Activity factor=1.2",
      (w, h, a, s, f) => ({
        BMR: 10 * w + 6.25 * h - 5 * a + s,
        TDEE: (10 * w + 6.25 * h - 5 * a + s) * f,
      }),
    ],
    Macros: [
      "Protein g=100,Carbs g=200,Fat g=60",
      (p, c, f) => ({ kcal: p * 4 + c * 4 + f * 9 }),
    ],
    Pace: [
      "Distance km=5,Minutes=30",
      (d, m) => ({ "Minutes per km": m / d, "km/h": (60 * d) / m }),
    ],
    Steps: ["Steps=8000,Stride cm=70", (s, l) => ({ km: (s * l) / 100000 })],
    Workout: [
      "Weight kg=50,Reps=8,Sets=3",
      (w, r, s) => ({
        "Volume kg": w * r * s,
        "Estimated one rep max kg": w * (1 + r / 30),
      }),
    ],
  },
);
group(
  "travel",
  "Travel & EV",
  "car",
  "green",
  "Compare fuel costs, electric charging and trip times.",
  {
    Fuel: [
      "Distance km=250,km per litre=15,Price per litre=100,People=2",
      (d, m, p, n) => ({
        Litres: d / m,
        Cost: (d / m) * p,
        "Per person": ((d / m) * p) / n,
      }),
    ],
    Mileage: ["Distance km=250,Litres=15", (d, l) => ({ "km/L": d / l })],
    "Travel time": [
      "Distance km=250,Speed km/h=60,Stops minutes=30",
      (d, s, m) => ({ Hours: d / s + m / 60 }),
    ],
    "EV charging": [
      "Battery kWh=50,From %=20,To %=80,Charger kW=7,Price per kWh=8",
      (b, a, c, w, p) => ({
        kWh: (b * (c - a)) / 100,
        "Ideal hours": (b * (c - a)) / 100 / w,
        Cost: ((b * (c - a)) / 100) * p,
      }),
    ],
    "EV range": [
      "Energy kWh=50,kWh per 100 km=15",
      (b, c) => ({ km: (b * 100) / c }),
    ],
  },
);
group(
  "home",
  "Home & Kitchen",
  "house",
  "orange",
  "Scale recipes and estimate materials and electricity costs.",
  {
    Recipe: [
      "Ingredient amount=200,Original portions=4,New portions=6",
      (a, b, c) => ({ Amount: (a * c) / b }),
    ],
    Electricity: [
      "Watts=100,Hours per day=8,Days=30,Cost per kWh=8",
      (w, h, d, c) => ({
        kWh: (w * h * d) / 1000,
        Cost: (w * h * d * c) / 1000,
      }),
    ],
    Paint: [
      "Area m²=40,Coats=2,Coverage m² per L=10",
      (a, c, l) => ({ Litres: (a * c) / l }),
    ],
    Tiles: [
      "Length m=4,Width m=3,Tile side cm=30,Waste %=10",
      (a, b, c, w) => ({
        Tiles: Math.ceil(((a * b * 10000) / c ** 2) * (1 + w / 100)),
      }),
    ],
    Concrete: [
      "Length m=4,Width m=3,Depth m=0.1",
      (a, b, c) => ({ "Volume m³": a * b * c }),
    ],
    Bricks: [
      "Wall area m²=10,Bricks per m²=60,Waste %=5",
      (a, b, w) => ({ Bricks: Math.ceil(a * b * (1 + w / 100)) }),
    ],
  },
);
group(
  "physics",
  "Physics & Mechanics",
  "orbit",
  "purple",
  "Explore motion, forces, energy, pressure and rotation in SI units.",
  {
    Motion: [
      "Initial speed=5,Acceleration=2,Seconds=10",
      (v, a, t) => ({ Speed: v + a * t, Distance: v * t + (a * t * t) / 2 }),
    ],
    Force: ["Mass=10,Acceleration=9.81", (m, a) => ({ Newtons: m * a })],
    Energy: [
      "Mass=10,Speed=5,Height=2",
      (m, v, h) => ({
        "Kinetic J": (m * v * v) / 2,
        "Potential J": m * 9.81 * h,
        Momentum: m * v,
      }),
    ],
    Pressure: ["Force=100,Area=2", (f, a) => ({ Pascals: f / a })],
    Density: ["Mass=10,Volume=2", (m, v) => ({ "kg/m³": m / v })],
    Projectile: [
      "Speed=20,Angle °=45",
      (v, a) => ({
        Range: (v * v * Math.sin((a * π) / 90)) / 9.81,
        "Peak height": (v * Math.sin((a * π) / 180)) ** 2 / 19.62,
      }),
    ],
    Torque: ["Force=10,Lever arm=2", (f, r) => ({ "N·m": f * r })],
    "Gear ratio": [
      "Input teeth=10,Output teeth=30,RPM=900",
      (a, b, r) => ({ Ratio: b / a, "Output rpm": (r * a) / b }),
    ],
  },
);
group(
  "electronics",
  "Electronics Calculator",
  "cpu",
  "blue",
  "Work with circuits, battery capacity and energy estimates.",
  {
    "Ohm’s law": [
      "Volts=12,Ohms=100",
      (v, r) => ({ Amps: v / r, Watts: (v * v) / r }),
    ],
    Resistance: [
      "Ohms A=100,Ohms B=200",
      (a, b) => ({ Series: a + b, Parallel: (a * b) / (a + b) }),
    ],
    Capacitance: [
      "Capacitor A=100,Capacitor B=200",
      (a, b) => ({ Parallel: a + b, Series: (a * b) / (a + b) }),
    ],
    LED: [
      "Supply V=5,Forward V=2,Current mA=20",
      (a, b, i) => ({ Ohms: ((a - b) * 1000) / i }),
    ],
    "Voltage divider": [
      "Volts=12,R1=100,R2=200",
      (v, a, b) => ({ Output: (v * b) / (a + b) }),
    ],
    RC: ["Ohms=1000,Microfarads=100", (r, c) => ({ Seconds: (r * c) / 1e6 })],
    Battery: [
      "Volts=12,Ah=100,Load W=100,Efficiency %=85",
      (v, a, w, e) => ({ Wh: v * a, Hours: (v * a * e) / 100 / w }),
    ],
    Solar: [
      "Panel W=400,Panels=4,Sun hours=5,Efficiency %=80",
      (w, n, h, e) => ({ "Daily kWh": (w * n * h * e) / 1e5 }),
    ],
  },
);
group(
  "marketing",
  "Marketing Calculator",
  "megaphone",
  "pink",
  "Calculate campaign costs, engagement and return on ad spend.",
  {
    Performance: [
      "Spend=1000,Impressions=50000,Clicks=1200,Orders=50,Revenue=5000",
      (s, i, c, o, r) => ({
        CPM: (s / i) * 1000,
        CPC: s / c,
        "CTR %": (c / i) * 100,
        "Conversion %": (o / c) * 100,
        ROAS: r / s,
      }),
    ],
    Engagement: [
      "Interactions=250,Followers=5000",
      (a, b) => ({ "Rate %": (100 * a) / b }),
    ],
    Earnings: ["Views=100000,RPM=2", (v, r) => ({ Revenue: (v * r) / 1000 })],
  },
);
group(
  "dimensions",
  "Design Calculator",
  "ruler",
  "green",
  "Calculate pixel density, proportions and typography sizes.",
  {
    "Aspect ratio": [
      "Width=1920,Height=1080,New width=1280",
      (w, h, a) => ({ Ratio: w / h, "New height": (a * h) / w }),
    ],
    PPI: [
      "Width px=1920,Height px=1080,Diagonal inches=24",
      (w, h, d) => ({ PPI: hypot(w, h) / d }),
    ],
    DPI: [
      "Pixels=1200,DPI=300",
      (p, d) => ({ Inches: p / d, Centimetres: (p / d) * 2.54 }),
    ],
    "Golden ratio": [
      "Length=100",
      (a) => ({ Longer: a * 1.618033989, Shorter: a / 1.618033989 }),
    ],
    "PX to REM": ["Pixels=24,Root px=16", (a, b) => ({ rem: a / b })],
  },
);
