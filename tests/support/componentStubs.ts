export const authShellStub = {
  setup() {
    return { setPhase: () => undefined }
  },
  template: '<div><slot :set-phase="setPhase" /></div>',
}

export const formStub = {
  emits: ['finish'],
  template: '<form @submit.prevent="$emit(\'finish\')"><slot /></form>',
}

export const formItemStub = {
  template: '<div><slot /></div>',
}

export const inputStub = {
  props: ['value'],
  emits: ['update:value'],
  template:
    '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />',
}

export const buttonStub = {
  props: ['htmlType'],
  emits: ['click'],
  template:
    '<button :type="htmlType === \'submit\' ? \'submit\' : \'button\'" @click="$emit(\'click\')"><slot /></button>',
}

export const alertStub = {
  props: ['message'],
  template: '<div class="test-alert">{{ message }}</div>',
}

export const authPageStubs = {
  AuthShell: authShellStub,
  AForm: formStub,
  AFormItem: formItemStub,
  AInput: inputStub,
  AInputPassword: inputStub,
  AButton: buttonStub,
  AAlert: alertStub,
  ArrowRightOutlined: true,
}
