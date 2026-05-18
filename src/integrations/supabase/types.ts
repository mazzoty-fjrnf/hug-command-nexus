export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      addons: {
        Row: {
          ativo: boolean
          descricao: string | null
          nome: string
          ordem: number
          preco: number
          slug: string
          unidade: string
        }
        Insert: {
          ativo?: boolean
          descricao?: string | null
          nome: string
          ordem?: number
          preco?: number
          slug: string
          unidade?: string
        }
        Update: {
          ativo?: boolean
          descricao?: string | null
          nome?: string
          ordem?: number
          preco?: number
          slug?: string
          unidade?: string
        }
        Relationships: []
      }
      adicionais: {
        Row: {
          id: string
          nome: string
          obrigatorio: boolean
          preco: number
          produto_id: string
          tenant_id: string
        }
        Insert: {
          id?: string
          nome: string
          obrigatorio?: boolean
          preco?: number
          produto_id: string
          tenant_id: string
        }
        Update: {
          id?: string
          nome?: string
          obrigatorio?: boolean
          preco?: number
          produto_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "adicionais_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adicionais_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria_central: {
        Row: {
          acao: string
          alvo_id: string | null
          alvo_tipo: string | null
          ator_email: string
          criado_em: string
          detalhes: Json | null
          id: string
        }
        Insert: {
          acao: string
          alvo_id?: string | null
          alvo_tipo?: string | null
          ator_email: string
          criado_em?: string
          detalhes?: Json | null
          id?: string
        }
        Update: {
          acao?: string
          alvo_id?: string | null
          alvo_tipo?: string | null
          ator_email?: string
          criado_em?: string
          detalhes?: Json | null
          id?: string
        }
        Relationships: []
      }
      auditoria_tenant: {
        Row: {
          acao: string
          alvo_id: string | null
          alvo_tipo: string | null
          ator_email: string
          ator_papel: string | null
          criado_em: string
          detalhes: Json | null
          id: string
          tenant_id: string
        }
        Insert: {
          acao: string
          alvo_id?: string | null
          alvo_tipo?: string | null
          ator_email: string
          ator_papel?: string | null
          criado_em?: string
          detalhes?: Json | null
          id?: string
          tenant_id: string
        }
        Update: {
          acao?: string
          alvo_id?: string | null
          alvo_tipo?: string | null
          ator_email?: string
          ator_papel?: string | null
          criado_em?: string
          detalhes?: Json | null
          id?: string
          tenant_id?: string
        }
        Relationships: []
      }
      avaliacoes: {
        Row: {
          comentario: string | null
          criado_em: string
          estrelas: number
          id: string
          pedido_id: string
          tenant_id: string
        }
        Insert: {
          comentario?: string | null
          criado_em?: string
          estrelas: number
          id?: string
          pedido_id: string
          tenant_id: string
        }
        Update: {
          comentario?: string | null
          criado_em?: string
          estrelas?: number
          id?: string
          pedido_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avaliacoes_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias: {
        Row: {
          ativo: boolean
          id: string
          nome: string
          ordem: number
          tenant_id: string
        }
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
          ordem?: number
          tenant_id: string
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
          ordem?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categorias_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      chamadas_garcom: {
        Row: {
          atendida: boolean
          atendida_em: string | null
          atendida_por: string | null
          criado_em: string
          id: string
          mesa_id: string | null
          mesa_numero: string
          tenant_id: string
        }
        Insert: {
          atendida?: boolean
          atendida_em?: string | null
          atendida_por?: string | null
          criado_em?: string
          id?: string
          mesa_id?: string | null
          mesa_numero: string
          tenant_id: string
        }
        Update: {
          atendida?: boolean
          atendida_em?: string | null
          atendida_por?: string | null
          criado_em?: string
          id?: string
          mesa_id?: string | null
          mesa_numero?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chamadas_garcom_atendida_por_fkey"
            columns: ["atendida_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chamadas_garcom_mesa_id_fkey"
            columns: ["mesa_id"]
            isOneToOne: false
            referencedRelation: "mesas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chamadas_garcom_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      comandas_mesa: {
        Row: {
          aberta_em: string
          aberta_por: string | null
          atualizado_em: string
          criado_em: string
          fechada_em: string | null
          fechada_por: string | null
          id: string
          mesa_numero: string
          pessoas: number
          status: string
          tenant_id: string
          total: number
        }
        Insert: {
          aberta_em?: string
          aberta_por?: string | null
          atualizado_em?: string
          criado_em?: string
          fechada_em?: string | null
          fechada_por?: string | null
          id?: string
          mesa_numero: string
          pessoas?: number
          status?: string
          tenant_id: string
          total?: number
        }
        Update: {
          aberta_em?: string
          aberta_por?: string | null
          atualizado_em?: string
          criado_em?: string
          fechada_em?: string | null
          fechada_por?: string | null
          id?: string
          mesa_numero?: string
          pessoas?: number
          status?: string
          tenant_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "comandas_mesa_aberta_por_fkey"
            columns: ["aberta_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_mesa_fechada_por_fkey"
            columns: ["fechada_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_mesa_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes: {
        Row: {
          balcao_ativo: boolean
          delivery_ativo: boolean
          horario_abertura: string | null
          horario_fechamento: string | null
          id: string
          mesa_ativo: boolean
          modo_rush_ativo: boolean
          pix_recebedor: string | null
          produto_destaque_id: string | null
          taxa_entrega: number
          tempo_estimado_minutos: number
          tempo_rush_adicional: number
          tenant_id: string
        }
        Insert: {
          balcao_ativo?: boolean
          delivery_ativo?: boolean
          horario_abertura?: string | null
          horario_fechamento?: string | null
          id?: string
          mesa_ativo?: boolean
          modo_rush_ativo?: boolean
          pix_recebedor?: string | null
          produto_destaque_id?: string | null
          taxa_entrega?: number
          tempo_estimado_minutos?: number
          tempo_rush_adicional?: number
          tenant_id: string
        }
        Update: {
          balcao_ativo?: boolean
          delivery_ativo?: boolean
          horario_abertura?: string | null
          horario_fechamento?: string | null
          id?: string
          mesa_ativo?: boolean
          modo_rush_ativo?: boolean
          pix_recebedor?: string | null
          produto_destaque_id?: string | null
          taxa_entrega?: number
          tempo_estimado_minutos?: number
          tempo_rush_adicional?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "configuracoes_produto_destaque_id_fkey"
            columns: ["produto_destaque_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "configuracoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      erros_log: {
        Row: {
          criado_em: string
          endpoint: string | null
          id: string
          mensagem: string | null
          status: number | null
          tenant_id: string | null
        }
        Insert: {
          criado_em?: string
          endpoint?: string | null
          id?: string
          mensagem?: string | null
          status?: number | null
          tenant_id?: string | null
        }
        Update: {
          criado_em?: string
          endpoint?: string | null
          id?: string
          mensagem?: string | null
          status?: number | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "erros_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      estacoes: {
        Row: {
          ativo: boolean | null
          icone: string
          id: string
          nome: string
          ordem: number | null
          tenant_id: string
        }
        Insert: {
          ativo?: boolean | null
          icone?: string
          id?: string
          nome: string
          ordem?: number | null
          tenant_id: string
        }
        Update: {
          ativo?: boolean | null
          icone?: string
          id?: string
          nome?: string
          ordem?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "estacoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_itens: {
        Row: {
          ativo: boolean
          atualizado_em: string
          categoria: Database["public"]["Enums"]["categoria_estoque"]
          codigo: string | null
          criado_em: string
          custo_unitario: number | null
          fornecedor: string | null
          id: string
          nome: string
          quantidade_atual: number
          quantidade_ideal: number | null
          quantidade_minima: number
          tenant_id: string
          ultima_movimentacao_em: string | null
          unidade: Database["public"]["Enums"]["unidade_medida"]
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          categoria?: Database["public"]["Enums"]["categoria_estoque"]
          codigo?: string | null
          criado_em?: string
          custo_unitario?: number | null
          fornecedor?: string | null
          id?: string
          nome: string
          quantidade_atual?: number
          quantidade_ideal?: number | null
          quantidade_minima?: number
          tenant_id: string
          ultima_movimentacao_em?: string | null
          unidade?: Database["public"]["Enums"]["unidade_medida"]
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          categoria?: Database["public"]["Enums"]["categoria_estoque"]
          codigo?: string | null
          criado_em?: string
          custo_unitario?: number | null
          fornecedor?: string | null
          id?: string
          nome?: string
          quantidade_atual?: number
          quantidade_ideal?: number | null
          quantidade_minima?: number
          tenant_id?: string
          ultima_movimentacao_em?: string | null
          unidade?: Database["public"]["Enums"]["unidade_medida"]
        }
        Relationships: [
          {
            foreignKeyName: "estoque_itens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_movimentacoes: {
        Row: {
          criado_em: string
          id: string
          item_id: string
          motivo: string | null
          pedido_id: string | null
          quantidade: number
          quantidade_anterior: number
          quantidade_posterior: number
          tenant_id: string
          tipo: Database["public"]["Enums"]["tipo_movimentacao"]
          usuario_id: string | null
        }
        Insert: {
          criado_em?: string
          id?: string
          item_id: string
          motivo?: string | null
          pedido_id?: string | null
          quantidade: number
          quantidade_anterior: number
          quantidade_posterior: number
          tenant_id: string
          tipo: Database["public"]["Enums"]["tipo_movimentacao"]
          usuario_id?: string | null
        }
        Update: {
          criado_em?: string
          id?: string
          item_id?: string
          motivo?: string | null
          pedido_id?: string | null
          quantidade?: number
          quantidade_anterior?: number
          quantidade_posterior?: number
          tenant_id?: string
          tipo?: Database["public"]["Enums"]["tipo_movimentacao"]
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "estoque_movimentacoes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "estoque_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      features_tenant: {
        Row: {
          ativo: boolean | null
          feature: string
          tenant_id: string
        }
        Insert: {
          ativo?: boolean | null
          feature: string
          tenant_id: string
        }
        Update: {
          ativo?: boolean | null
          feature?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "features_tenant_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_status_pedido: {
        Row: {
          criado_em: string | null
          id: string
          pedido_id: string | null
          status_anterior: string | null
          status_novo: string | null
          tenant_id: string | null
          usuario_id: string | null
        }
        Insert: {
          criado_em?: string | null
          id?: string
          pedido_id?: string | null
          status_anterior?: string | null
          status_novo?: string | null
          tenant_id?: string | null
          usuario_id?: string | null
        }
        Update: {
          criado_em?: string | null
          id?: string
          pedido_id?: string | null
          status_anterior?: string | null
          status_novo?: string | null
          tenant_id?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historico_status_pedido_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_status_pedido_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_status_pedido_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      itens_pedido: {
        Row: {
          id: string
          nome: string
          observacao: string | null
          pedido_id: string
          preco_unitario: number
          produto_id: string | null
          quantidade: number
          subtotal: number
          tenant_id: string
        }
        Insert: {
          id?: string
          nome: string
          observacao?: string | null
          pedido_id: string
          preco_unitario: number
          produto_id?: string | null
          quantidade?: number
          subtotal: number
          tenant_id: string
        }
        Update: {
          id?: string
          nome?: string
          observacao?: string | null
          pedido_id?: string
          preco_unitario?: number
          produto_id?: string | null
          quantidade?: number
          subtotal?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "itens_pedido_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_pedido_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_pedido_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mesas: {
        Row: {
          ativa: boolean
          atualizado_em: string
          capacidade: number
          criado_em: string
          id: string
          nome: string
          numero: number
          qrcode_token: string
          slug: string
          status: Database["public"]["Enums"]["mesa_status"]
          tenant_id: string
        }
        Insert: {
          ativa?: boolean
          atualizado_em?: string
          capacidade?: number
          criado_em?: string
          id?: string
          nome: string
          numero: number
          qrcode_token?: string
          slug: string
          status?: Database["public"]["Enums"]["mesa_status"]
          tenant_id: string
        }
        Update: {
          ativa?: boolean
          atualizado_em?: string
          capacidade?: number
          criado_em?: string
          id?: string
          nome?: string
          numero?: number
          qrcode_token?: string
          slug?: string
          status?: Database["public"]["Enums"]["mesa_status"]
          tenant_id?: string
        }
        Relationships: []
      }
      mesas_config: {
        Row: {
          area: string
          ativo: boolean
          atualizado_em: string
          criado_em: string
          id: string
          numero: number
          ordem: number
          tenant_id: string
        }
        Insert: {
          area?: string
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          id?: string
          numero: number
          ordem?: number
          tenant_id: string
        }
        Update: {
          area?: string
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          id?: string
          numero?: number
          ordem?: number
          tenant_id?: string
        }
        Relationships: []
      }
      movimentacoes_caixa: {
        Row: {
          categoria: string | null
          comanda_id: string | null
          criado_em: string
          id: string
          motivo: string | null
          tenant_id: string
          tipo: string
          usuario_id: string | null
          valor: number
        }
        Insert: {
          categoria?: string | null
          comanda_id?: string | null
          criado_em?: string
          id?: string
          motivo?: string | null
          tenant_id: string
          tipo: string
          usuario_id?: string | null
          valor: number
        }
        Update: {
          categoria?: string | null
          comanda_id?: string | null
          criado_em?: string
          id?: string
          motivo?: string | null
          tenant_id?: string
          tipo?: string
          usuario_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "movimentacoes_caixa_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas_mesa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_caixa_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_caixa_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      notas_fiscais: {
        Row: {
          atualizado_em: string
          cancelada_em: string | null
          chave_acesso: string | null
          comanda_id: string | null
          cpf_cnpj: string | null
          criado_em: string
          email_destinatario: string | null
          emitida_em: string | null
          id: string
          mensagem_erro: string | null
          nfeio_id: string | null
          nome_destinatario: string | null
          numero_nota: string | null
          pdf_url: string | null
          pedido_id: string | null
          serie: string | null
          status: string
          tenant_id: string
          tentativas: number
          tipo: string
          valor_desconto: number | null
          valor_impostos: number | null
          valor_total: number
          xml_url: string | null
        }
        Insert: {
          atualizado_em?: string
          cancelada_em?: string | null
          chave_acesso?: string | null
          comanda_id?: string | null
          cpf_cnpj?: string | null
          criado_em?: string
          email_destinatario?: string | null
          emitida_em?: string | null
          id?: string
          mensagem_erro?: string | null
          nfeio_id?: string | null
          nome_destinatario?: string | null
          numero_nota?: string | null
          pdf_url?: string | null
          pedido_id?: string | null
          serie?: string | null
          status?: string
          tenant_id: string
          tentativas?: number
          tipo?: string
          valor_desconto?: number | null
          valor_impostos?: number | null
          valor_total: number
          xml_url?: string | null
        }
        Update: {
          atualizado_em?: string
          cancelada_em?: string | null
          chave_acesso?: string | null
          comanda_id?: string | null
          cpf_cnpj?: string | null
          criado_em?: string
          email_destinatario?: string | null
          emitida_em?: string | null
          id?: string
          mensagem_erro?: string | null
          nfeio_id?: string | null
          nome_destinatario?: string | null
          numero_nota?: string | null
          pdf_url?: string | null
          pedido_id?: string | null
          serie?: string | null
          status?: string
          tenant_id?: string
          tentativas?: number
          tipo?: string
          valor_desconto?: number | null
          valor_impostos?: number | null
          valor_total?: number
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notas_fiscais_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas_mesa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes_outbox: {
        Row: {
          canal: string | null
          criado_em: string | null
          destinatario: string | null
          id: string
          mensagem: string | null
          payload: Json | null
          pedido_id: string | null
          status: string | null
          tenant_id: string | null
        }
        Insert: {
          canal?: string | null
          criado_em?: string | null
          destinatario?: string | null
          id?: string
          mensagem?: string | null
          payload?: Json | null
          pedido_id?: string | null
          status?: string | null
          tenant_id?: string | null
        }
        Update: {
          canal?: string | null
          criado_em?: string | null
          destinatario?: string | null
          id?: string
          mensagem?: string | null
          payload?: Json | null
          pedido_id?: string | null
          status?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_outbox_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_outbox_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos: {
        Row: {
          comanda_id: string | null
          criado_em: string | null
          forma: string | null
          id: string
          pedido_id: string | null
          status: string
          tenant_id: string | null
          valor: number | null
        }
        Insert: {
          comanda_id?: string | null
          criado_em?: string | null
          forma?: string | null
          id?: string
          pedido_id?: string | null
          status?: string
          tenant_id?: string | null
          valor?: number | null
        }
        Update: {
          comanda_id?: string | null
          criado_em?: string | null
          forma?: string | null
          id?: string
          pedido_id?: string | null
          status?: string
          tenant_id?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas_mesa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          atualizado_em: string
          canal: Database["public"]["Enums"]["canal_pedido"] | null
          cliente_endereco: string | null
          cliente_nome: string | null
          cliente_telefone: string | null
          comanda_id: string | null
          criado_em: string
          desconto: number
          forma_pagamento: string | null
          id: string
          mesa_id: string | null
          mesa_numero: string | null
          modo: string
          numero: number
          observacoes: string | null
          origem: string | null
          origem_detalhe: string | null
          pessoas: number
          status: string
          tenant_id: string
          total: number
        }
        Insert: {
          atualizado_em?: string
          canal?: Database["public"]["Enums"]["canal_pedido"] | null
          cliente_endereco?: string | null
          cliente_nome?: string | null
          cliente_telefone?: string | null
          comanda_id?: string | null
          criado_em?: string
          desconto?: number
          forma_pagamento?: string | null
          id?: string
          mesa_id?: string | null
          mesa_numero?: string | null
          modo: string
          numero: number
          observacoes?: string | null
          origem?: string | null
          origem_detalhe?: string | null
          pessoas?: number
          status?: string
          tenant_id: string
          total?: number
        }
        Update: {
          atualizado_em?: string
          canal?: Database["public"]["Enums"]["canal_pedido"] | null
          cliente_endereco?: string | null
          cliente_nome?: string | null
          cliente_telefone?: string | null
          comanda_id?: string | null
          criado_em?: string
          desconto?: number
          forma_pagamento?: string | null
          id?: string
          mesa_id?: string | null
          mesa_numero?: string | null
          modo?: string
          numero?: number
          observacoes?: string | null
          origem?: string | null
          origem_detalhe?: string | null
          pessoas?: number
          status?: string
          tenant_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas_mesa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_mesa_id_fkey"
            columns: ["mesa_id"]
            isOneToOne: false
            referencedRelation: "mesas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_seq: {
        Row: {
          tenant_id: string
          ultimo: number
        }
        Insert: {
          tenant_id: string
          ultimo?: number
        }
        Update: {
          tenant_id?: string
          ultimo?: number
        }
        Relationships: []
      }
      planos: {
        Row: {
          ativo: boolean
          descricao: string | null
          destaque: boolean
          features_incluidas: Json
          nome: string
          ordem: number
          preco_anual: number | null
          preco_mensal: number
          slug: string
        }
        Insert: {
          ativo?: boolean
          descricao?: string | null
          destaque?: boolean
          features_incluidas?: Json
          nome: string
          ordem?: number
          preco_anual?: number | null
          preco_mensal?: number
          slug: string
        }
        Update: {
          ativo?: boolean
          descricao?: string | null
          destaque?: boolean
          features_incluidas?: Json
          nome?: string
          ordem?: number
          preco_anual?: number | null
          preco_mensal?: number
          slug?: string
        }
        Relationships: []
      }
      plataforma_config: {
        Row: {
          atualizado_em: string
          email_suporte: string | null
          id: string
          logo_url: string | null
          mensagem_rodape: string | null
          nome: string
        }
        Insert: {
          atualizado_em?: string
          email_suporte?: string | null
          id?: string
          logo_url?: string | null
          mensagem_rodape?: string | null
          nome?: string
        }
        Update: {
          atualizado_em?: string
          email_suporte?: string | null
          id?: string
          logo_url?: string | null
          mensagem_rodape?: string | null
          nome?: string
        }
        Relationships: []
      }
      print_jobs: {
        Row: {
          criado_em: string | null
          id: string
          impresso_em: string | null
          payload: Json | null
          pedido_id: string | null
          status: string | null
          tenant_id: string | null
          tentativas: number | null
          tipo: string | null
        }
        Insert: {
          criado_em?: string | null
          id?: string
          impresso_em?: string | null
          payload?: Json | null
          pedido_id?: string | null
          status?: string | null
          tenant_id?: string | null
          tentativas?: number | null
          tipo?: string | null
        }
        Update: {
          criado_em?: string | null
          id?: string
          impresso_em?: string | null
          payload?: Json | null
          pedido_id?: string | null
          status?: string | null
          tenant_id?: string | null
          tentativas?: number | null
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "print_jobs_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "print_jobs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          ativo: boolean
          categoria_id: string | null
          criado_em: string
          descricao: string | null
          destaque: boolean
          estacao_id: string | null
          id: string
          imagem_url: string | null
          nome: string
          preco: number
          tenant_id: string
          vendidos_hoje: number
        }
        Insert: {
          ativo?: boolean
          categoria_id?: string | null
          criado_em?: string
          descricao?: string | null
          destaque?: boolean
          estacao_id?: string | null
          id?: string
          imagem_url?: string | null
          nome: string
          preco?: number
          tenant_id: string
          vendidos_hoje?: number
        }
        Update: {
          ativo?: boolean
          categoria_id?: string | null
          criado_em?: string
          descricao?: string | null
          destaque?: boolean
          estacao_id?: string | null
          id?: string
          imagem_url?: string | null
          nome?: string
          preco?: number
          tenant_id?: string
          vendidos_hoje?: number
        }
        Relationships: [
          {
            foreignKeyName: "produtos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_estacao_id_fkey"
            columns: ["estacao_id"]
            isOneToOne: false
            referencedRelation: "estacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_addons: {
        Row: {
          addon_slug: string
          ativado_em: string
          ativo: boolean
          tenant_id: string
        }
        Insert: {
          addon_slug: string
          ativado_em?: string
          ativo?: boolean
          tenant_id: string
        }
        Update: {
          addon_slug?: string
          ativado_em?: string
          ativo?: boolean
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_addons_addon_slug_fkey"
            columns: ["addon_slug"]
            isOneToOne: false
            referencedRelation: "addons"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "tenant_addons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_settings: {
        Row: {
          atualizado_em: string
          criado_em: string
          id: string
          nfeio_ambiente: string
          nfeio_api_key: string | null
          nfeio_company_id: string | null
          tenant_id: string
        }
        Insert: {
          atualizado_em?: string
          criado_em?: string
          id?: string
          nfeio_ambiente?: string
          nfeio_api_key?: string | null
          nfeio_company_id?: string | null
          tenant_id: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          id?: string
          nfeio_ambiente?: string
          nfeio_api_key?: string | null
          nfeio_company_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          ativo: boolean
          cardapio_publico: boolean
          cor_principal: string
          criado_em: string
          endereco: string | null
          id: string
          logo_url: string | null
          nome: string
          plano: string
          slug: string
          telefone: string | null
          whatsapp: string | null
        }
        Insert: {
          ativo?: boolean
          cardapio_publico?: boolean
          cor_principal?: string
          criado_em?: string
          endereco?: string | null
          id?: string
          logo_url?: string | null
          nome: string
          plano?: string
          slug: string
          telefone?: string | null
          whatsapp?: string | null
        }
        Update: {
          ativo?: boolean
          cardapio_publico?: boolean
          cor_principal?: string
          criado_em?: string
          endereco?: string | null
          id?: string
          logo_url?: string | null
          nome?: string
          plano?: string
          slug?: string
          telefone?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      usuarios: {
        Row: {
          criado_em: string
          email: string
          id: string
          nome: string | null
          papel: string
          tenant_id: string | null
        }
        Insert: {
          criado_em?: string
          email: string
          id?: string
          nome?: string | null
          papel: string
          tenant_id?: string | null
        }
        Update: {
          criado_em?: string
          email?: string
          id?: string
          nome?: string | null
          papel?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "usuarios_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_logs: {
        Row: {
          created_at: string
          evento: string
          id: string
          mensagem_erro: string | null
          origem: string
          payload: Json | null
          status: string
        }
        Insert: {
          created_at?: string
          evento: string
          id?: string
          mensagem_erro?: string | null
          origem: string
          payload?: Json | null
          status: string
        }
        Update: {
          created_at?: string
          evento?: string
          id?: string
          mensagem_erro?: string | null
          origem?: string
          payload?: Json | null
          status?: string
        }
        Relationships: []
      }
      webhooks: {
        Row: {
          ativo: boolean | null
          evento: string | null
          id: string
          secret: string | null
          tenant_id: string | null
          url: string | null
        }
        Insert: {
          ativo?: boolean | null
          evento?: string | null
          id?: string
          secret?: string | null
          tenant_id?: string | null
          url?: string | null
        }
        Update: {
          ativo?: boolean | null
          evento?: string | null
          id?: string
          secret?: string | null
          tenant_id?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "webhooks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      chamar_garcom: {
        Args: { _mesa_id?: string; _mesa_numero: string; _tenant_id: string }
        Returns: string
      }
      criar_pedido_publico: {
        Args: { _itens: Json; _pedido: Json }
        Returns: string
      }
      current_tenant_id: { Args: never; Returns: string }
      current_user_papel: { Args: never; Returns: string }
      get_comanda_publica: {
        Args: { _mesa_numero: string; _tenant: string }
        Returns: Json
      }
      get_configuracoes_publicas: {
        Args: { _tenant: string }
        Returns: {
          balcao_ativo: boolean
          delivery_ativo: boolean
          horario_abertura: string
          horario_fechamento: string
          mesa_ativo: boolean
          modo_rush_ativo: boolean
          taxa_entrega: number
          tempo_estimado_minutos: number
          tempo_rush_adicional: number
        }[]
      }
      get_mesa_by_token: {
        Args: { _token: string }
        Returns: {
          mesa_id: string
          mesa_nome: string
          mesa_numero: number
          tenant_id: string
          tenant_slug: string
        }[]
      }
      get_pedido_publico: {
        Args: { _id: string }
        Returns: {
          cliente_nome: string
          criado_em: string
          id: string
          modo: string
          numero: number
          status: string
          tenant_id: string
          total: number
        }[]
      }
      get_troco_pedido_publico: { Args: { _id: string }; Returns: number }
      incrementar_total_comanda: {
        Args: { _delta: number; _id: string }
        Returns: undefined
      }
      listar_webhook_logs_nota: {
        Args: { _nfeio_id: string }
        Returns: {
          created_at: string
          evento: string
          id: string
          mensagem_erro: string | null
          origem: string
          payload: Json | null
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "webhook_logs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      proximo_numero_pedido: { Args: { _tenant: string }; Returns: number }
      registrar_movimentacao: {
        Args: {
          _item_id: string
          _motivo?: string
          _quantidade: number
          _tipo: Database["public"]["Enums"]["tipo_movimentacao"]
        }
        Returns: {
          criado_em: string
          id: string
          item_id: string
          motivo: string | null
          pedido_id: string | null
          quantidade: number
          quantidade_anterior: number
          quantidade_posterior: number
          tenant_id: string
          tipo: Database["public"]["Enums"]["tipo_movimentacao"]
          usuario_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "estoque_movimentacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rotacionar_token_mesa: { Args: { _mesa_id: string }; Returns: string }
      seed_mesas_padrao: { Args: { _tenant: string }; Returns: number }
    }
    Enums: {
      canal_pedido: "delivery" | "retirada" | "mesa" | "balcao"
      categoria_estoque:
        | "ingrediente"
        | "bebida"
        | "embalagem"
        | "limpeza"
        | "outro"
      mesa_status: "livre" | "ocupada" | "reservada" | "bloqueada"
      tipo_movimentacao: "entrada" | "saida" | "ajuste_inventario" | "correcao"
      unidade_medida: "un" | "kg" | "g" | "l" | "ml" | "cx" | "pct"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      canal_pedido: ["delivery", "retirada", "mesa", "balcao"],
      categoria_estoque: [
        "ingrediente",
        "bebida",
        "embalagem",
        "limpeza",
        "outro",
      ],
      mesa_status: ["livre", "ocupada", "reservada", "bloqueada"],
      tipo_movimentacao: ["entrada", "saida", "ajuste_inventario", "correcao"],
      unidade_medida: ["un", "kg", "g", "l", "ml", "cx", "pct"],
    },
  },
} as const
