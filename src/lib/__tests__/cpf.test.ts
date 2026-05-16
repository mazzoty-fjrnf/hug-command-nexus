import { describe, it, expect } from "vitest";
import { formatCpf, formatCpfWithCaret, validarCpf, cpfDigits } from "@/lib/cpf";

describe("formatCpf", () => {
  it("aplica máscara progressivamente", () => {
    expect(formatCpf("")).toBe("");
    expect(formatCpf("123")).toBe("123");
    expect(formatCpf("1234")).toBe("123.4");
    expect(formatCpf("123456")).toBe("123.456");
    expect(formatCpf("1234567")).toBe("123.456.7");
    expect(formatCpf("123456789")).toBe("123.456.789");
    expect(formatCpf("1234567890")).toBe("123.456.789-0");
    expect(formatCpf("12345678901")).toBe("123.456.789-01");
  });

  it("ignora caracteres não numéricos e limita a 11 dígitos", () => {
    expect(formatCpf("abc123.456.789-01xyz")).toBe("123.456.789-01");
    expect(formatCpf("123456789012345")).toBe("123.456.789-01");
  });
});

describe("formatCpfWithCaret", () => {
  it("mantém o caret após o último dígito digitado", () => {
    // usuário digitou "1234" — caret no fim
    const r = formatCpfWithCaret("1234", 4);
    expect(r.value).toBe("123.4");
    expect(r.caret).toBe(5);
  });

  it("salta o ponto inserido pela máscara", () => {
    // ao digitar o 4º dígito, caret não deve ficar antes do "."
    const r = formatCpfWithCaret("123.4", 5);
    expect(r.value).toBe("123.4");
    expect(r.caret).toBe(5);
  });

  it("preserva edição no meio do valor", () => {
    // valor bruto "12356789012" com caret após o "3" (3 dígitos)
    const r = formatCpfWithCaret("12356789012", 3);
    expect(r.value).toBe("123.567.890-12");
    expect(r.caret).toBe(3);
  });

  it("trata caret fora dos limites com segurança", () => {
    expect(formatCpfWithCaret("123", -5).caret).toBe(0);
    expect(formatCpfWithCaret("123", 999).caret).toBe(3);
  });
});

describe("validarCpf", () => {
  it("aceita CPFs válidos conhecidos", () => {
    expect(validarCpf("529.982.247-25")).toBe(true);
    expect(validarCpf("52998224725")).toBe(true);
    expect(validarCpf("111.444.777-35")).toBe(true);
  });

  it("rejeita CPFs com dígitos verificadores incorretos", () => {
    expect(validarCpf("529.982.247-26")).toBe(false);
    expect(validarCpf("111.444.777-30")).toBe(false);
  });

  it("rejeita sequências de dígitos repetidos", () => {
    for (const d of ["00000000000", "11111111111", "22222222222", "99999999999"]) {
      expect(validarCpf(d)).toBe(false);
    }
  });

  it("rejeita CPFs com tamanho incorreto", () => {
    expect(validarCpf("")).toBe(false);
    expect(validarCpf("123")).toBe(false);
    expect(validarCpf("1234567890")).toBe(false); // 10 dígitos
    expect(validarCpf("123456789012")).toBe(false); // 12 dígitos
  });

  it("ignora caracteres não numéricos antes de validar", () => {
    expect(validarCpf("529.982.247-25")).toBe(true);
    expect(validarCpf("529 982 247 25")).toBe(true);
    expect(validarCpf("abc52998224725xyz")).toBe(true);
  });
});

describe("cpfDigits", () => {
  it("extrai apenas dígitos", () => {
    expect(cpfDigits("529.982.247-25")).toBe("52998224725");
    expect(cpfDigits("")).toBe("");
  });
});