// Lint rules for `spec.dataPolicy` (v1 spec 7.2): its `inputs` and `outputs` entries name declared
// inputs and step outputs. An entry that names nothing classifies nothing.

/**
 * @param {object | undefined} dataPolicy `spec.dataPolicy`
 * @param {{inputNames: Set<string>, outputNames: Set<string>}} declared names of the workflow
 * @param {{warn: Function, ptr: Function}} report
 */
export function checkDataPolicyNames(dataPolicy, { inputNames, outputNames }, { warn, ptr }) {
  (dataPolicy?.inputs ?? []).forEach((entry, i) => {
    if (!inputNames.has(entry.name)) {
      warn('lint.data-policy-unknown-input', '7.2', ptr('spec', 'dataPolicy', 'inputs', i, 'name'), `dataPolicy.inputs names "${entry.name}", which is not a declared input; the classification applies to nothing`);
    }
  });
  (dataPolicy?.outputs ?? []).forEach((entry, i) => {
    if (!outputNames.has(entry.name)) {
      warn('lint.data-policy-unknown-output', '7.2', ptr('spec', 'dataPolicy', 'outputs', i, 'name'), `dataPolicy.outputs names "${entry.name}", which no step declares as an output; the classification applies to nothing`);
    }
  });
}
