package com.biciclo.config.seed;

import com.biciclo.common.enums.CriterioConquista;
import com.biciclo.common.enums.Role;
import com.biciclo.common.enums.StatusAlerta;
import com.biciclo.common.enums.StatusAnalise;
import com.biciclo.common.enums.StatusCupom;
import com.biciclo.common.enums.TipoAlvoAvaliacao;
import com.biciclo.common.enums.TipoMovimento;
import com.biciclo.common.enums.TipoPoi;
import com.biciclo.common.enums.TipoReferencia;
import com.biciclo.common.firestore.FirestoreUtils;
import com.biciclo.domain.alerta.AlertaInfraestrutura;
import com.biciclo.domain.alerta.AlertaRepository;
import com.biciclo.domain.avaliacao.Avaliacao;
import com.biciclo.domain.avaliacao.AvaliacaoRepository;
import com.biciclo.domain.conquista.Conquista;
import com.biciclo.domain.conquista.ConquistaRepository;
import com.biciclo.domain.cupom.Cupom;
import com.biciclo.domain.cupom.CupomRepository;
import com.biciclo.domain.extrato.ExtratoPontos;
import com.biciclo.domain.extrato.ExtratoPontosRepository;
import com.biciclo.domain.parceiro.Parceiro;
import com.biciclo.domain.parceiro.ParceiroRepository;
import com.biciclo.domain.pontointeresse.PontoInteresse;
import com.biciclo.domain.pontointeresse.PontoInteresseRepository;
import com.biciclo.domain.recompensa.Recompensa;
import com.biciclo.domain.recompensa.RecompensaRepository;
import com.biciclo.domain.trajeto.Trajeto;
import com.biciclo.domain.trajeto.TrajetoRepository;
import com.biciclo.domain.usuario.Usuario;
import com.biciclo.domain.usuario.UsuarioRepository;
import com.google.cloud.firestore.FieldPath;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.GeoPoint;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.WriteBatch;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Popula o Firestore com dados fictícios para testar e apresentar o app.
 *
 * <p>Só roda no perfil dev e só quando pedido:
 * <pre>
 * mvnw spring-boot:run "-Dspring-boot.run.arguments=--app.seed.executar=true --app.seed.encerrar=true --spring.main.web-application-type=none"
 * </pre>
 * Para apagar o que o seed criou, use {@code --app.seed.remover=true} no lugar de {@code executar}.
 *
 * <p>Todo documento criado aqui tem id começando com {@value #PREFIXO}: rodar de novo
 * sobrescreve os mesmos documentos (não duplica) e a remoção não toca em dados reais.
 * Os usuários fictícios não existem no Firebase Auth, então ninguém consegue entrar com eles;
 * eles servem para aparecer em listas, avaliações e na área admin.
 */
@Component
@Profile("dev")
@ConditionalOnExpression("${app.seed.executar:false} or ${app.seed.remover:false}")
class SeedDadosFicticios implements ApplicationRunner {

    static final String PREFIXO = "seed-";

    private static final Logger log = LoggerFactory.getLogger(SeedDadosFicticios.class);

    private static final List<String> COLECOES = List.of(
            "usuarios", "parceiros", "pontos_interesse", "recompensas", "trajetos",
            "extrato_pontos", "cupons", "alertas_infraestrutura", "avaliacoes",
            "conquistas", "conquistas_reivindicadas");

    /** Recompensa cadastrada para DAR 100 pontos à primeira usuária; virou conquista. */
    private static final String RECOMPENSA_PRIMEIRO_USUARIO = "hIpVVPaBqbpiDbvWFcKk";

    private static final long DIA = 24L * 60 * 60 * 1000;

    private final Firestore firestore;
    private final UsuarioRepository usuarios;
    private final ParceiroRepository parceiros;
    private final PontoInteresseRepository pois;
    private final RecompensaRepository recompensas;
    private final TrajetoRepository trajetos;
    private final ExtratoPontosRepository extratos;
    private final CupomRepository cupons;
    private final AlertaRepository alertas;
    private final AvaliacaoRepository avaliacoes;
    private final ConquistaRepository conquistas;
    private final Environment env;
    private final ApplicationContext contexto;

    /** Semente fixa: rodar de novo gera exatamente os mesmos dados. */
    private final Random rnd = new Random(42);
    private final long agora = System.currentTimeMillis();

    SeedDadosFicticios(Firestore firestore, UsuarioRepository usuarios, ParceiroRepository parceiros,
                       PontoInteresseRepository pois, RecompensaRepository recompensas,
                       TrajetoRepository trajetos, ExtratoPontosRepository extratos,
                       CupomRepository cupons, AlertaRepository alertas,
                       AvaliacaoRepository avaliacoes, ConquistaRepository conquistas,
                       Environment env, ApplicationContext contexto) {
        this.firestore = firestore;
        this.usuarios = usuarios;
        this.parceiros = parceiros;
        this.pois = pois;
        this.recompensas = recompensas;
        this.trajetos = trajetos;
        this.extratos = extratos;
        this.cupons = cupons;
        this.alertas = alertas;
        this.avaliacoes = avaliacoes;
        this.conquistas = conquistas;
        this.env = env;
        this.contexto = contexto;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (env.getProperty("app.seed.remover", Boolean.class, false)) {
            remover();
        } else {
            popular();
        }
        if (env.getProperty("app.seed.encerrar", Boolean.class, false)) {
            System.exit(SpringApplication.exit(contexto, () -> 0));
        }
    }

    // ------------------------------------------------------------------ popular

    private record Pessoa(String id, String nome, String email) {}

    private void popular() {
        List<Pessoa> ciclistas = criarCiclistas();
        List<String> idsParceiros = criarParceiros();
        List<PontoInteresse> listaPois = criarPois();
        List<Recompensa> listaRecompensas = criarRecompensas(idsParceiros);
        int nConquistas = criarConquistas();
        int nReivindicadas = 0;

        int nTrajetos = 0, nCupons = 0, nExtrato = 0;
        for (int i = 0; i < ciclistas.size(); i++) {
            Pessoa c = ciclistas.get(i);
            int saldo = 0;
            double metrosAprovados = 0;

            int quantos = 3 + rnd.nextInt(6);
            for (int t = 0; t < quantos; t++) {
                Trajeto trajeto = criarTrajeto(c.id(), PREFIXO + "trj-" + i + "-" + t);
                nTrajetos++;
                if (trajeto.getStatusAnalise() == StatusAnalise.APROVADO && trajeto.getPontosGanhos() > 0) {
                    salvarExtrato(PREFIXO + "ext-" + i + "-t" + t, c.id(), TipoMovimento.ENTRADA,
                            trajeto.getPontosGanhos(), TipoReferencia.TRAJETO, trajeto.getId(), trajeto.getCreatedAt());
                    saldo += trajeto.getPontosGanhos();
                    metrosAprovados += trajeto.getDistanciaMetros();
                    nExtrato++;
                }
            }

            // Quem já passou dos 10 km reivindica a primeira conquista.
            if (metrosAprovados >= 10_000) {
                String conquistaId = PREFIXO + "conq-10km";
                Date quando = new Date(agora - rnd.nextInt(10) * DIA);
                FirestoreUtils.await(firestore.collection("conquistas_reivindicadas")
                        .document(conquistaId + "_" + c.id())
                        .set(Map.of("conquistaId", conquistaId, "usuarioId", c.id(), "pontos", 50, "createdAt", quando)));
                salvarExtrato(PREFIXO + "ext-" + i + "-q", c.id(), TipoMovimento.ENTRADA, 50,
                        TipoReferencia.CONQUISTA, conquistaId, quando);
                saldo += 50;
                nReivindicadas++;
                nExtrato++;
            }

            // Resgata recompensas enquanto o saldo permitir (no máximo 2).
            for (int k = 0; k < 2; k++) {
                Recompensa r = listaRecompensas.get(rnd.nextInt(listaRecompensas.size()));
                if (!Boolean.TRUE.equals(r.getAtiva()) || r.getCustoPontos() > saldo) {
                    continue;
                }
                Date quando = new Date(agora - rnd.nextInt(20) * DIA - rnd.nextInt(86_400_000));
                Cupom cupom = new Cupom();
                cupom.setId(PREFIXO + "cup-" + i + "-" + k);
                cupom.setCodigoValidacao(cupom.getId());
                cupom.setRecompensaId(r.getId());
                cupom.setCiclistaId(c.id());
                cupom.setDataResgate(quando);
                if (rnd.nextBoolean()) {
                    cupom.setStatus(StatusCupom.UTILIZADO);
                    cupom.setDataUtilizacao(new Date(quando.getTime() + rnd.nextInt(3 * 86_400_000)));
                } else {
                    cupom.setStatus(StatusCupom.PENDENTE);
                }
                cupons.save(cupom);
                salvarExtrato(PREFIXO + "ext-" + i + "-c" + k, c.id(), TipoMovimento.SAIDA,
                        r.getCustoPontos(), TipoReferencia.CUPOM, cupom.getId(), quando);
                saldo -= r.getCustoPontos();
                nCupons++;
                nExtrato++;
            }

            Usuario u = usuarios.findById(c.id()).orElseThrow();
            u.setSaldoPontos(saldo);
            usuarios.save(u);
        }

        int nAlertas = criarAlertas(ciclistas);
        int nAvaliacoes = criarAvaliacoes(ciclistas, listaPois);

        log.info("Seed concluído: {} ciclistas, {} parceiros, {} pontos de interesse, {} recompensas, "
                        + "{} trajetos, {} cupons, {} lançamentos de extrato, {} alertas, {} avaliações, "
                        + "{} conquistas ({} reivindicadas).",
                ciclistas.size(), idsParceiros.size(), listaPois.size(), listaRecompensas.size(),
                nTrajetos, nCupons, nExtrato, nAlertas, nAvaliacoes, nConquistas, nReivindicadas);
    }

    /**
     * Metas de distância e a conquista da primeira usuária. A recompensa antiga
     * "primeiro usuário" cobrava 100 pontos em vez de dar: é desativada aqui.
     */
    private int criarConquistas() {
        record C(String id, String titulo, String descricao, int pontos, CriterioConquista criterio,
                 Double metaKm, List<String> emails) {}
        List<C> dados = List.of(
                new C("conq-primeiro-usuario", "Primeiro usuário",
                        "É uma honra ter você como nosso primeiro usuário! Para celebrar esse início, "
                                + "preparamos um presente especial: 100 pontos para você.",
                        100, CriterioConquista.USUARIO, null, List.of("sasahh@gmail.com")),
                new C("conq-10km", "Primeiros 10 km", "Some 10 km em trajetos aprovados.",
                        50, CriterioConquista.DISTANCIA_TOTAL, 10.0, List.of()),
                new C("conq-50km", "Pedalante: 50 km", "Some 50 km em trajetos aprovados.",
                        150, CriterioConquista.DISTANCIA_TOTAL, 50.0, List.of()),
                new C("conq-100km", "Maratonista: 100 km", "Some 100 km em trajetos aprovados.",
                        300, CriterioConquista.DISTANCIA_TOTAL, 100.0, List.of()));
        for (C d : dados) {
            Conquista c = new Conquista();
            c.setId(PREFIXO + d.id());
            c.setTitulo(d.titulo());
            c.setDescricao(d.descricao());
            c.setPontos(d.pontos());
            c.setCriterio(d.criterio());
            c.setMetaKm(d.metaKm());
            c.setEmails(d.emails());
            c.setAtiva(true);
            c.setCreatedAt(new Date(agora - 60 * DIA));
            conquistas.save(c);
        }

        recompensas.findById(RECOMPENSA_PRIMEIRO_USUARIO).ifPresent(r -> {
            if (Boolean.TRUE.equals(r.getAtiva())) {
                r.setAtiva(false);
                recompensas.save(r);
                log.info("Seed: recompensa \"{}\" desativada (virou a conquista Primeiro usuário).", r.getTitulo());
            }
        });
        return dados.size();
    }

    private List<Pessoa> criarCiclistas() {
        String[] nomes = {
                "Ana Beatriz Souza", "Bruno Henrique Lima", "Camila Ferreira", "Diego Martins",
                "Eduarda Ramos", "Felipe Costa", "Gabriela Nunes", "Henrique Alves",
                "Isabela Rocha", "João Pedro Silva", "Larissa Mendes", "Mateus Oliveira",
        };
        List<Pessoa> lista = new ArrayList<>();
        for (int i = 0; i < nomes.length; i++) {
            String id = PREFIXO + "ciclista-" + (i + 1);
            String email = "ciclista" + (i + 1) + "@exemplo.com";
            salvarUsuario(id, nomes[i], email, Role.CYCLIST);
            lista.add(new Pessoa(id, nomes[i], email));
        }
        return lista;
    }

    private List<String> criarParceiros() {
        record Loja(String nome, String cnpj, double lat, double lng) {}
        List<Loja> lojas = List.of(
                new Loja("Café Pedal Lagoa", "11.111.111/0001-11", -27.6033, -48.4669),
                new Loja("Bike Center Trindade", "22.222.222/0001-22", -27.5869, -48.5221),
                new Loja("Açaí da Beira-Mar", "33.333.333/0001-33", -27.5795, -48.5457));
        List<String> ids = new ArrayList<>();
        for (int i = 0; i < lojas.size(); i++) {
            Loja l = lojas.get(i);
            String id = PREFIXO + "parceiro-" + (i + 1);
            salvarUsuario(id, l.nome(), "parceiro" + (i + 1) + "@exemplo.com", Role.PARTNER);
            Parceiro p = new Parceiro();
            p.setId(id);
            p.setUsuarioId(id);
            p.setNomeFantasia(l.nome());
            p.setCnpj(l.cnpj());
            p.setLatitude(l.lat());
            p.setLongitude(l.lng());
            p.setAtivo(true);
            parceiros.save(p);
            ids.add(id);
        }
        return ids;
    }

    private void salvarUsuario(String id, String nome, String email, Role role) {
        Usuario u = new Usuario();
        u.setId(id);
        u.setFirebaseUid(id);
        u.setNome(nome);
        u.setEmail(email);
        u.setRole(role);
        u.setProvedor("seed");
        u.setSaldoPontos(0);
        u.setCreatedAt(new Date(agora - (30 + rnd.nextInt(60)) * DIA));
        usuarios.save(u);
    }

    private List<PontoInteresse> criarPois() {
        record P(TipoPoi tipo, String descricao, double lat, double lng, Integer capacidade) {}
        List<P> dados = List.of(
                new P(TipoPoi.BICICLETARIO, "Bicicletário da UFSC - Reitoria", -27.6005, -48.5195, 40),
                new P(TipoPoi.BICICLETARIO, "Bicicletário do Mercado Público", -27.5973, -48.5527, 20),
                new P(TipoPoi.BICICLETARIO, "Bicicletário da Beira-Mar (trapiche)", -27.5822, -48.5470, 16),
                new P(TipoPoi.BICICLETARIO, "Bicicletário do Shopping Iguatemi", -27.5867, -48.5306, 30),
                new P(TipoPoi.BICICLETARIO, "Bicicletário da Lagoa da Conceição", -27.6024, -48.4675, 12),
                new P(TipoPoi.BICICLETARIO, "Bicicletário do Parque de Coqueiros", -27.6055, -48.5800, 10),
                new P(TipoPoi.BICICLETARIO, "Bicicletário da Praça XV", -27.5960, -48.5497, 14),
                new P(TipoPoi.BICICLETARIO, "Bicicletário do Campeche", -27.6767, -48.4878, 8),
                new P(TipoPoi.OFICINA, "Oficina Roda Livre", -27.5911, -48.5145, null),
                new P(TipoPoi.OFICINA, "Pedal Fix - Centro", -27.5948, -48.5462, null),
                new P(TipoPoi.OFICINA, "Bike Reparos Estreito", -27.5918, -48.5880, null),
                new P(TipoPoi.OFICINA, "Estação de reparo da Lagoa", -27.6070, -48.4720, null),
                new P(TipoPoi.PONTO_APOIO, "Bebedouro da Beira-Mar Norte", -27.5760, -48.5420, null),
                new P(TipoPoi.PONTO_APOIO, "Ponto de apoio da ciclovia da Via Expressa Sul", -27.6320, -48.5400, null),
                new P(TipoPoi.PONTO_APOIO, "Calibrador público da Trindade", -27.5880, -48.5230, null),
                new P(TipoPoi.PONTO_APOIO, "Bebedouro do Parque da Luz", -27.5915, -48.5590, null),
                new P(TipoPoi.TERMINAL, "TICEN - Terminal de Integração do Centro", -27.5986, -48.5536, 50),
                new P(TipoPoi.TERMINAL, "TITRI - Terminal da Trindade", -27.5862, -48.5225, 30),
                new P(TipoPoi.TERMINAL, "TILAG - Terminal da Lagoa", -27.5990, -48.4700, 20),
                new P(TipoPoi.TERMINAL, "TIRIO - Terminal do Rio Tavares", -27.6430, -48.4870, 20),
                new P(TipoPoi.TERMINAL, "TISAN - Terminal de Santo Antônio de Lisboa", -27.5080, -48.5170, 10));
        List<PontoInteresse> lista = new ArrayList<>();
        for (int i = 0; i < dados.size(); i++) {
            P d = dados.get(i);
            PontoInteresse poi = new PontoInteresse();
            poi.setId(PREFIXO + "poi-" + (i + 1));
            poi.setTipo(d.tipo());
            poi.setDescricao(d.descricao());
            poi.setLocalizacao(new GeoPoint(d.lat(), d.lng()));
            poi.setCapacidade(d.capacidade());
            // Um ponto desativado para testar a área admin.
            poi.setAtivo(i != 7);
            poi.setOrigem("MANUAL");
            poi.setUpdatedAt(new Date(agora - rnd.nextInt(30) * DIA));
            lista.add(poi);
        }
        pois.saveAll(lista); // também calcula o geohash
        return lista;
    }

    private List<Recompensa> criarRecompensas(List<String> parceirosIds) {
        record R(int parceiro, String titulo, String descricao, int custo, int estoque, Integer validadeDias, boolean ativa) {}
        List<R> dados = List.of(
                new R(0, "Café expresso grátis", "Um expresso no balcão do Café Pedal Lagoa.", 50, 40, 60, true),
                new R(0, "10% no brunch de domingo", "Desconto no brunch para quem chegar de bike.", 120, 15, 30, true),
                new R(1, "Revisão básica com 30% de desconto", "Regulagem de freio e câmbio, lubrificação e calibragem.", 300, 10, 90, true),
                new R(1, "Câmara de ar grátis", "Uma câmara de ar aro 26 ou 29.", 200, 20, null, true),
                new R(1, "Kit de luzes LED", "Farol e lanterna recarregáveis.", 600, 5, 120, true),
                new R(2, "Açaí 300 ml", "Açaí com duas coberturas à escolha.", 80, 50, 45, true),
                new R(2, "Combo açaí + água", "Açaí 500 ml e uma água mineral.", 150, 0, 45, true),
                new R(2, "Promoção de verão (encerrada)", "Recompensa antiga, já desativada.", 100, 10, -10, false));
        List<Recompensa> lista = new ArrayList<>();
        for (int i = 0; i < dados.size(); i++) {
            R d = dados.get(i);
            Recompensa r = new Recompensa();
            r.setId(PREFIXO + "rec-" + (i + 1));
            r.setParceiroId(parceirosIds.get(d.parceiro()));
            r.setTitulo(d.titulo());
            r.setDescricao(d.descricao());
            r.setCustoPontos(d.custo());
            r.setQuantidadeEstoque(d.estoque());
            r.setDataExpiracao(d.validadeDias() == null ? null
                    : LocalDate.now().plus(d.validadeDias(), ChronoUnit.DAYS).toString());
            r.setAtiva(d.ativa());
            lista.add(recompensas.save(r));
        }
        return lista;
    }

    /**
     * Trajeto em linha quase reta entre dois pontos de Florianópolis. A maioria é
     * aprovada; alguns são rejeitados (curto demais ou rápido demais), como faria a API.
     */
    private Trajeto criarTrajeto(String ciclistaId, String id) {
        double[][] bairros = {
                {-27.5954, -48.5480}, {-27.6005, -48.5195}, {-27.5822, -48.5470}, {-27.6024, -48.4675},
                {-27.5918, -48.5880}, {-27.6320, -48.5400}, {-27.5862, -48.5225}, {-27.5730, -48.5090},
        };
        double[] a = bairros[rnd.nextInt(bairros.length)];
        double[] b = bairros[rnd.nextInt(bairros.length)];
        int sorteio = rnd.nextInt(10);
        if (sorteio == 0) { // curto demais
            b = new double[]{a[0] + 0.0008, a[1] + 0.0004};
        }
        int n = 12;
        List<GeoPoint> pontos = new ArrayList<>();
        double distancia = 0;
        double[] anterior = null;
        for (int i = 0; i <= n; i++) {
            double lat = a[0] + (b[0] - a[0]) * i / n + (rnd.nextDouble() - 0.5) * 0.0006;
            double lng = a[1] + (b[1] - a[1]) * i / n + (rnd.nextDouble() - 0.5) * 0.0006;
            if (anterior != null) {
                distancia += haversine(anterior[0], anterior[1], lat, lng);
            }
            anterior = new double[]{lat, lng};
            pontos.add(new GeoPoint(lat, lng));
        }
        double kmh = sorteio == 1 ? 75 + rnd.nextInt(20) : 12 + rnd.nextInt(10); // 1 em 10 "de carro"
        int duracao = Math.max(60, (int) (distancia / 1000.0 / kmh * 3600));
        double media = Math.round((distancia / 1000.0) / (duracao / 3600.0) * 10) / 10.0;
        boolean aprovado = distancia >= 200 && media <= 60;

        Trajeto t = new Trajeto();
        t.setId(id);
        t.setCiclistaId(ciclistaId);
        t.setTrajeto(pontos);
        t.setDistanciaMetros(Math.round(distancia * 10) / 10.0);
        t.setDuracaoSegundos(duracao);
        t.setVelocidadeMedia(media);
        t.setStatusAnalise(aprovado ? StatusAnalise.APROVADO : StatusAnalise.REJEITADO);
        t.setPontosGanhos(aprovado ? (int) Math.floor(distancia / 1000.0 * 10) : 0);
        t.setCreatedAt(new Date(agora - rnd.nextInt(45) * DIA - rnd.nextInt(86_400_000)));
        return trajetos.save(t);
    }

    private void salvarExtrato(String id, String ciclistaId, TipoMovimento tipo, int quantidade,
                               TipoReferencia refTipo, String refId, Date quando) {
        ExtratoPontos e = new ExtratoPontos();
        e.setId(id);
        e.setCiclistaId(ciclistaId);
        e.setTipoMovimento(tipo);
        e.setQuantidade(quantidade);
        e.setReferenciaTipo(refTipo);
        e.setReferenciaId(refId);
        e.setCreatedAt(quando);
        extratos.save(e);
    }

    private int criarAlertas(List<Pessoa> ciclistas) {
        record A(String tipo, String descricao, double lat, double lng, StatusAlerta status) {}
        List<A> dados = List.of(
                new A("BURACO", "Buraco grande na ciclovia perto do trapiche.", -27.5830, -48.5465, StatusAlerta.ABERTO),
                new A("ILUMINACAO", "Trecho sem iluminação à noite na Beira-Mar Norte.", -27.5745, -48.5400, StatusAlerta.EM_ANALISE),
                new A("OBSTRUCAO", "Carro estacionado em cima da ciclofaixa.", -27.5890, -48.5240, StatusAlerta.ABERTO),
                new A("SINALIZACAO", "Pintura da ciclofaixa apagada no cruzamento.", -27.5960, -48.5420, StatusAlerta.RESOLVIDO),
                new A("BURACO", "Bueiro sem tampa na Via Expressa Sul.", -27.6300, -48.5390, StatusAlerta.ABERTO),
                new A("OBSTRUCAO", "Galhos caídos bloqueando a ciclovia da Lagoa.", -27.6040, -48.4690, StatusAlerta.RESOLVIDO),
                new A("SINALIZACAO", "Falta placa de travessia de ciclistas.", -27.5920, -48.5870, StatusAlerta.EM_ANALISE));
        for (int i = 0; i < dados.size(); i++) {
            A d = dados.get(i);
            AlertaInfraestrutura a = new AlertaInfraestrutura();
            a.setId(PREFIXO + "alerta-" + (i + 1));
            a.setCiclistaId(ciclistas.get(rnd.nextInt(ciclistas.size())).id());
            a.setTipo(d.tipo());
            a.setDescricao(d.descricao());
            a.setLocalizacao(new GeoPoint(d.lat(), d.lng()));
            a.setStatus(d.status());
            Date criado = new Date(agora - (1 + rnd.nextInt(25)) * DIA);
            a.setCreatedAt(criado);
            if (d.status() != StatusAlerta.ABERTO) {
                a.setUpdatedAt(new Date(criado.getTime() + (1 + rnd.nextInt(3)) * DIA));
            }
            alertas.save(a);
        }
        return dados.size();
    }

    private int criarAvaliacoes(List<Pessoa> ciclistas, List<PontoInteresse> listaPois) {
        String[][] comentarios = {
                {"Lotado e mal cuidado.", "Não recomendo."},
                {"Poderia ser melhor.", "Falta cobertura para chuva."},
                {"Ok, cumpre o que promete.", "Razoável."},
                {"Muito bom, sempre tem vaga.", "Bem localizado."},
                {"Excelente! Seguro e bem iluminado.", "Perfeito para quem pedala todo dia."},
        };
        int total = 0;
        for (PontoInteresse poi : listaPois) {
            if (!Boolean.TRUE.equals(poi.getAtivo())) {
                continue;
            }
            int quantos = rnd.nextInt(4); // 0 a 3 avaliações por ponto
            List<Pessoa> sorteados = new ArrayList<>(ciclistas);
            java.util.Collections.shuffle(sorteados, rnd);
            for (Pessoa c : sorteados.subList(0, quantos)) {
                int nota = 2 + rnd.nextInt(4); // 2 a 5
                Avaliacao av = new Avaliacao();
                // Mesmo formato de id do AvaliacaoService (alvo + usuário).
                av.setId("POI:" + poi.getId() + ":" + c.id());
                av.setAlvoTipo(TipoAlvoAvaliacao.POI);
                av.setAlvoId(poi.getId());
                av.setAlvo("POI:" + poi.getId());
                av.setUsuarioId(c.id());
                av.setNomeUsuario(c.nome());
                av.setNota(nota);
                av.setComentario(rnd.nextInt(4) == 0 ? null : comentarios[nota - 1][rnd.nextInt(2)]);
                Date quando = new Date(agora - rnd.nextInt(30) * DIA - rnd.nextInt(86_400_000));
                av.setCreatedAt(quando);
                av.setUpdatedAt(quando);
                avaliacoes.save(av);
                total++;
            }
        }
        return total;
    }

    private static double haversine(double lat1, double lng1, double lat2, double lng2) {
        double r = 6_371_000, rad = Math.PI / 180;
        double dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
        double h = Math.pow(Math.sin(dLat / 2), 2)
                + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.pow(Math.sin(dLng / 2), 2);
        return 2 * r * Math.asin(Math.sqrt(h));
    }

    // ------------------------------------------------------------------ remover

    /**
     * Apaga só os documentos do seed: ids que começam com {@value #PREFIXO}
     * e, em avaliacoes, os que referenciam um POI ou usuário do seed.
     */
    private void remover() {
        int total = 0;
        for (String colecao : COLECOES) {
            List<QueryDocumentSnapshot> docs = new ArrayList<>(FirestoreUtils.await(
                    firestore.collection(colecao)
                            .whereGreaterThanOrEqualTo(FieldPath.documentId(), PREFIXO)
                            .whereLessThan(FieldPath.documentId(), PREFIXO + "")
                            .get()).getDocuments());
            if (colecao.equals("avaliacoes")) {
                docs.addAll(FirestoreUtils.await(firestore.collection(colecao)
                        .whereGreaterThanOrEqualTo("usuarioId", PREFIXO)
                        .whereLessThan("usuarioId", PREFIXO + "")
                        .get()).getDocuments());
            }
            for (int i = 0; i < docs.size(); i += 400) {
                WriteBatch batch = firestore.batch();
                docs.subList(i, Math.min(i + 400, docs.size())).forEach(d -> batch.delete(d.getReference()));
                FirestoreUtils.await(batch.commit());
            }
            log.info("Seed: {} documento(s) removido(s) de {}", docs.size(), colecao);
            total += docs.size();
        }
        log.info("Seed removido: {} documento(s) no total.", total);
    }
}
