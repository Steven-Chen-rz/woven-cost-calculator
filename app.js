const materialTypes = {
  warpSilk: { label: "经丝", suffix: "（D）", axis: "warp", defaultLoss: 1.08 },
  warpYarn: { label: "经纱", suffix: "（S）", axis: "warp", defaultLoss: 1.08 },
  weftSilk: { label: "纬丝", suffix: "（D）", axis: "weft", defaultLoss: 1.0 },
  weftYarn: { label: "纬纱", suffix: "（S）", axis: "weft", defaultLoss: 1.0 }
};

const state = {
  materials: []
};

const warpMaterialBody = document.querySelector("#warp-material-body");
const weftMaterialBody = document.querySelector("#weft-material-body");
const numberFormat = new Intl.NumberFormat("zh-CN", {
  minimumFractionDigits: 6,
  maximumFractionDigits: 6
});

bindBaseInputs();
bindButtons();
renderMaterials();
recalculate();

function bindBaseInputs() {
  document.querySelectorAll("input[type='number']").forEach((input) => {
    input.addEventListener("input", recalculate);
  });
}

function bindButtons() {
  document.querySelector("#fill-demo").addEventListener("click", fillDemo);
  document.querySelector("#reset-form").addEventListener("click", resetForm);
  document.querySelector("#add-warp-silk").addEventListener("click", () => addMaterial("warpSilk"));
  document.querySelector("#add-warp-yarn").addEventListener("click", () => addMaterial("warpYarn"));
  document.querySelector("#add-weft-silk").addEventListener("click", () => addMaterial("weftSilk"));
  document.querySelector("#add-weft-yarn").addEventListener("click", () => addMaterial("weftYarn"));
}

function addMaterial(type, values = {}) {
  const config = materialTypes[type];
  const count = state.materials.filter((item) => item.type === type).length + 1;
  const material = {
    id: `${type}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    type,
    name: `${config.label}${count}${config.suffix}`,
    spec: values.spec ?? 0,
    price: values.price ?? 0,
    ratio: values.ratio ?? 0,
    loss: values.loss ?? config.defaultLoss
  };

  state.materials.push(material);
  renderMaterials();
  recalculate();
}

function removeMaterial(id) {
  state.materials = state.materials.filter((item) => item.id !== id);
  renderMaterials();
  recalculate();
}

function renderMaterials() {
  warpMaterialBody.innerHTML = renderBody("warp");
  weftMaterialBody.innerHTML = renderBody("weft");

  document.querySelectorAll("[data-action='remove-material']").forEach((button) => {
    button.addEventListener("click", () => removeMaterial(button.dataset.id));
  });

  document.querySelectorAll("[data-material-id]").forEach((row) => {
    row.querySelectorAll("input").forEach((input) => {
      input.addEventListener("input", (event) => updateMaterial(row.dataset.materialId, event.target.dataset.field, event.target.value));
    });
  });
}

function renderBody(axis) {
  const materials = state.materials.filter((item) => materialTypes[item.type].axis === axis);
  if (materials.length === 0) {
    return `
      <tr class="empty-row">
        <td colspan="8">${axis === "warp" ? "还没有经向材料，点击上方按钮添加经丝或经纱。" : "还没有纬向材料，点击上方按钮添加纬丝或纬纱。"}</td>
      </tr>
    `;
  }

  return materials.map((item) => `
    <tr data-material-id="${item.id}">
      <td class="item-name" data-label="项目">${item.name}</td>
      <td data-label="规格"><input data-field="spec" type="number" step="any" value="${item.spec}"></td>
      <td data-label="价格"><input data-field="price" type="number" step="any" value="${item.price}"></td>
      <td data-label="占比"><input data-field="ratio" type="number" step="any" value="${item.ratio}"></td>
      <td data-label="损耗"><input data-field="loss" type="number" step="any" value="${item.loss}"></td>
      <td class="output" data-label="用量" data-output="usage">0.000000</td>
      <td class="output" data-label="成本" data-output="cost">0.000000</td>
      <td data-label="操作"><button type="button" class="tiny-button" data-action="remove-material" data-id="${item.id}">删除</button></td>
    </tr>
  `).join("");
}

function updateMaterial(id, field, rawValue) {
  const material = state.materials.find((item) => item.id === id);
  if (!material) {
    return;
  }

  const value = Number(rawValue);
  material[field] = Number.isFinite(value) ? value : 0;
  recalculate();
}

function readNumber(id) {
  const value = Number(document.querySelector(`#${id}`).value);
  return Number.isFinite(value) ? value : 0;
}

function safeDivide(top, bottom) {
  return bottom === 0 ? 0 : top / bottom;
}

function format(value) {
  return numberFormat.format(Number.isFinite(value) ? value : 0);
}

function calculateUsage(type, values) {
  const { spec, ratio, loss, warpDensity, weftDensity, width, wasteEdge } = values;

  switch (type) {
    case "warpSilk":
      return safeDivide(spec, 9) * warpDensity * width * ratio * loss / 1000;
    case "warpYarn":
      return safeDivide(5905, spec) * warpDensity * width * ratio * loss / 10000;
    case "weftSilk":
      return safeDivide(spec, 9) * weftDensity / 2.54 * (width * 2.54 + wasteEdge) * ratio / 1000;
    case "weftYarn":
      return safeDivide(5905, spec) * weftDensity / 2.54 * (width * 2.54 + wasteEdge) * ratio / 10000;
    default:
      return 0;
  }
}

function recalculate() {
  const base = {
    warpDensity: readNumber("warpDensity"),
    weftDensity: readNumber("weftDensity"),
    width: readNumber("width"),
    sizingCost: readNumber("sizingCost"),
    wasteEdge: readNumber("wasteEdge"),
    dobbyRate: readNumber("dobbyRate"),
    plainRate: readNumber("plainRate")
  };

  let totalUsage = 0;
  let totalMaterialCost = 0;

  state.materials.forEach((item) => {
    const usage = calculateUsage(item.type, {
      ...base,
      spec: item.spec,
      ratio: item.ratio,
      loss: item.loss
    });
    const cost = usage * item.price / 1000000;
    const row = document.querySelector(`[data-material-id='${item.id}']`);

    if (row) {
      row.querySelector("[data-output='usage']").textContent = format(usage);
      row.querySelector("[data-output='cost']").textContent = format(cost);
    }

    totalUsage += usage;
    totalMaterialCost += cost;
  });

  const shippingCost = totalUsage / 1000;
  const dobbyMachineCost = base.weftDensity / 2.54 * base.dobbyRate;
  const plainMachineCost = base.weftDensity / 2.54 * base.plainRate;
  const plainTotal = totalMaterialCost + shippingCost + base.sizingCost + plainMachineCost;
  const dobbyTotal = totalMaterialCost + shippingCost + base.sizingCost + dobbyMachineCost;

  document.querySelector("#shippingCost").textContent = format(shippingCost);
  document.querySelector("#materialCost").textContent = format(totalMaterialCost);
  document.querySelector("#plainMachineCost").textContent = format(plainMachineCost);
  document.querySelector("#dobbyMachineCost").textContent = format(dobbyMachineCost);
  document.querySelector("#plainTotal").textContent = format(plainTotal);
  document.querySelector("#dobbyTotal").textContent = format(dobbyTotal);

  document.querySelector("#plainMachineFormula").textContent =
    `${format(base.weftDensity)} / 2.54 × ${format(base.plainRate)} = ${format(plainMachineCost)}`;
  document.querySelector("#dobbyMachineFormula").textContent =
    `${format(base.weftDensity)} / 2.54 × ${format(base.dobbyRate)} = ${format(dobbyMachineCost)}`;
}

function fillDemo() {
  const demoValues = {
    warpDensity: 133,
    weftDensity: 72,
    width: 63,
    sizingCost: 0.18,
    wasteEdge: 6,
    dobbyRate: 0.07,
    plainRate: 0.04
  };

  Object.entries(demoValues).forEach(([key, value]) => {
    document.querySelector(`#${key}`).value = value;
  });

  state.materials = [];
  addMaterial("warpSilk", { spec: 20, price: 68000, ratio: 0.52, loss: 1.08 });
  addMaterial("warpYarn", { spec: 40, price: 26000, ratio: 0.48, loss: 1.08 });
  addMaterial("weftSilk", { spec: 20, price: 68000, ratio: 0.35, loss: 1 });
  addMaterial("weftYarn", { spec: 40, price: 26000, ratio: 0.65, loss: 1 });
}

function resetForm() {
  document.querySelectorAll("input[type='number']").forEach((input) => {
    if (input.id === "wasteEdge") {
      input.value = 6;
      return;
    }
    if (input.id === "dobbyRate") {
      input.value = 0.07;
      return;
    }
    if (input.id === "plainRate") {
      input.value = 0.04;
      return;
    }
    input.value = 0;
  });

  state.materials = [];
  renderMaterials();
  recalculate();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
