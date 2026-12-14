/* =====================================================================
   HƯỚNG DẪN TỪNG MÀN HÌNH (nút "Hướng dẫn" dưới tiêu đề, bấm để xổ ra)
   Mỗi mục: mo = màn hình để làm gì; buoc = các bước; luu = lưu ý.
   Chữ cố định do app viết (không lấy từ dữ liệu) nên được dùng thẳng HTML.
   ===================================================================== */
const luiNgay = () => so(S.dm?.ch?.so_ngay_lui ?? 2);
const HD = {
  'bao-ca': () => laDuyet() ? {
    mo: 'Báo ca 7 ngày gần đây của cả xí nghiệp: xem từng báo ca và nhập hộ cho công nhân.',
    buoc: [
      'Gõ tên, mã NV hoặc trạng thái vào ô lọc để tìm nhanh; bấm một báo ca để xem chi tiết.',
      'Công nhân quên báo quá hạn hoặc không dùng được điện thoại: bấm <b>+ Nhập hộ</b>, chọn công nhân, ngày, ca rồi <b>Tạo báo ca</b>.',
      'Thêm dòng như công nhân, xem lại rồi bấm <b>Gửi duyệt</b>.',
    ],
    luu: [
      'Báo ca bạn nhập hộ phải do quản đốc hoặc trưởng ca khác duyệt.',
      'Nguyên công đã giao đích danh cho ai thì chỉ nhập hộ được cho đúng người đó.',
      'Duyệt báo ca ở mục <b>Duyệt</b>.',
    ],
  } : {
    mo: 'Báo ca của bạn theo từng ngày. Mỗi ngày một báo ca, ghi mọi việc làm trong ca.',
    buoc: [
      'Bấm <b>+ Báo ca mới</b>, chọn ngày, ca rồi bấm <b>Tạo báo ca</b>. Ngày đó đã có báo ca thì mở báo ca đó để thêm dòng.',
      'Trong báo ca, bấm <b>+ Thêm dòng gia công</b> cho từng việc đã làm; có dừng máy, chờ việc thì bấm <b>+ Thêm dừng máy / chờ việc</b>.',
      'Xem lại rồi bấm <b>Gửi duyệt</b>.',
      'Bấm vào một báo ca trong danh sách để xem, sửa hoặc theo dõi trạng thái.',
    ],
    luu: [
      'Nháp: sửa thoải mái. Chờ duyệt: muốn sửa thì bấm <b>Rút lại</b>. Bị trả lại: sửa theo lý do trong khung đỏ rồi gửi lại. Đã duyệt mà sai: bấm <b>Yêu cầu sửa</b>.',
      `Được báo lùi tối đa ${luiNgay()} ngày; quá hạn thì nhờ trưởng ca nhập hộ.`,
      '<b>In phiếu tháng</b>: xem và in phiếu báo ca tháng của bạn.',
      'Nhãn <b>Vừa được sửa</b>: trưởng ca, quản đốc đã sửa số báo ca của bạn mà bạn chưa xem. Mở báo ca để xem ai sửa, sửa gì, lý do.',
    ],
  },
  'bao-ca-moi': () => ({
    mo: laDuyet() ? 'Tạo báo ca nhập hộ cho một công nhân.' : 'Tạo báo ca cho một ngày làm việc.',
    buoc: [
      ...(laDuyet() ? ['Chọn <b>Công nhân</b>: gõ tên hoặc mã NV để lọc.'] : []),
      'Chọn <b>Ngày báo ca</b>.',
      'Chọn <b>Ca làm việc</b>; app tự điền giờ công theo độ dài ca. Làm thêm giờ thì sửa <b>Giờ công (phút)</b>.',
      'Bấm <b>Tạo báo ca</b>, rồi thêm các dòng gia công.',
    ],
    luu: [
      'Ca đêm qua 0 giờ thì chọn ngày bắt đầu ca.',
      'Mỗi người mỗi ngày một báo ca. Ngày đã có báo ca thì mở báo ca đó để thêm dòng.',
    ],
  }),
  'bao-ca-ct': () => ({
    mo: 'Mọi việc làm trong ca này. Mỗi dòng là một chi tiết, một nguyên công, trên một máy.',
    buoc: [
      'Bấm <b>+ Thêm dòng gia công</b>: chọn dòng công việc (việc được giao hiện đầu), nguyên công, máy; ghi SL OK, SL NG, phút máy chạy rồi bấm <b>Lưu</b>.',
      'Có NG thì ghi thêm số biên bản nhập phế và nguyên nhân lỗi. NG do nhiều lỗi thì bấm <b>＋ Thêm nguyên nhân</b> để tách cho khớp số NG.',
      'Máy dừng hoặc chờ việc thì bấm <b>+ Thêm dừng máy / chờ việc</b>, chọn lý do, ghi số phút.',
      'Xem lại phần tổng ở đầu trang rồi bấm <b>Gửi duyệt</b>.',
    ],
    luu: [
      'Làm một chi tiết trên 2 máy, hoặc 2 nguyên công khác nhau, thì ghi thành 2 dòng.',
      'Chưa xong chiếc nào (gia công dở) thì để OK = 0, NG = 0, chỉ ghi phút máy.',
      'Sai sau khi gửi: đang chờ duyệt thì bấm <b>Rút lại</b>; đã duyệt thì bấm <b>Yêu cầu sửa</b>.',
      'Người khác sửa số sau khi gửi thì khung <b>Báo ca đã được sửa</b> ghi rõ ai sửa, lúc nào, số cũ, số mới và lý do.',
      ...(laDuyet() ? ['Báo ca chờ duyệt của người khác: <b>Duyệt</b>, <b>Trả lại</b> kèm lý do, hoặc <b>Sửa số liệu</b> khi sai nhỏ đã hỏi rõ công nhân.'] : []),
    ],
  }),
  viec: () => ({
    mo: 'Các nguyên công trên phiếu đang mở đã giao đích danh cho bạn, kèm số lượng của bạn. "Còn" = giao − đã duyệt (gồm cả NG).',
    buoc: [
      'Làm một việc: bấm <b>+ Báo ca việc này</b>. App mở báo ca hôm nay, điền sẵn chi tiết, nguyên công, máy; chỉ còn ghi OK, NG, phút máy rồi <b>Lưu</b>.',
      'Làm nhiều việc: tick <b>Chọn</b> ở từng việc, rồi bấm <b>Báo ca … việc đã chọn</b> ở thanh dưới. App mở lần lượt từng việc; việc chưa làm thì bấm <b>Bỏ qua</b>.',
      'Tìm theo số phiếu, KH lệnh, sản phẩm, chi tiết; lọc nhanh Đang làm dở, Khẩn, quá hạn, Sắp đến hạn.',
    ],
    luu: [
      'Có phiếu việc in giấy: cuối ca quét mã QR ở góc phiếu để báo ca các việc trên phiếu.',
      'Việc đã đủ số bị ẩn; bỏ tick <b>Ẩn việc đã đủ</b> để xem lại.',
      'Nguyên công không giao cho ai thì vẫn báo ca bình thường từ màn Báo ca.',
    ],
  }),
  duyet: () => ({
    mo: 'Báo ca và yêu cầu sửa đang chờ duyệt. Báo ca có NG, đứng máy nhiều hay giờ công lớn có cảnh báo để xem kỹ.',
    buoc: [
      'Nhiều báo ca thì gõ tên, mã CN, số phiếu, máy vào ô <b>Tìm</b>, hoặc lọc theo ngày, ca, nhóm, tổ, cảnh báo. Trên điện thoại bấm <b>Lọc, gộp nhóm</b>.',
      'Bấm vào thẻ để xem chi tiết; báo ca đã xem ổn thì tick ô vuông để chọn.',
      'Bấm <b>Duyệt đã chọn</b>. <b>Chọn tất cả đang hiện</b> chỉ chọn những báo ca đang thấy.',
      'Báo ca sai: mở ra rồi bấm <b>Trả lại</b> kèm lý do, hoặc <b>Sửa số liệu</b> nếu sai nhỏ đã hỏi rõ công nhân.',
      'Yêu cầu sửa ở cuối trang (cũng lọc theo ô Tìm): so số cũ (đỏ) với số mới (xanh), rồi bấm <b>Chấp nhận</b> hoặc <b>Từ chối</b> kèm lý do.',
    ],
    luu: [
      'Không ai tự duyệt được báo ca mình làm hoặc nhập hộ.',
      'Hai người cùng duyệt một lúc không sao: báo ca người kia đã xử lý được bỏ qua.',
    ],
  }),
  phieu: () => ({
    mo: 'Phiếu giao việc của xí nghiệp. Công nhân chỉ báo ca được vào dòng của phiếu đang mở. Phiếu khẩn cấp và sắp đến hạn hiện lên trước.',
    buoc: [
      ...(laQD() ? ['Tạo phiếu: bấm <b>+ Phiếu mới</b> để nhập tay, hoặc <b>Nhập từ Excel</b> để nhập nhiều phiếu một lần.'] : []),
      'Bấm một phiếu để xem từng dòng, thêm nguyên công, phân việc cho người làm.',
      'Còn nguyên công chưa giao người thì bấm <b>Xem và giao việc</b> ở dòng nhắc đầu trang.',
      ...(laQD() ? ['NG đã duyệt chưa giao bù: bấm <b>Tạo phiếu bù</b> ở mục NG chưa giao bù.'] : []),
    ],
    luu: [
      'Tab Đang mở, Đã đóng, Tất cả. Ô tìm theo số phiếu, KH lệnh, sản phẩm, chi tiết, ghi chú, không cần gõ dấu.',
      'Mỗi lần hiện 50 phiếu; bấm <b>Tải thêm</b> để xem tiếp.',
    ],
  }),
  'phieu-moi': () => ({
    mo: 'Tạo một phiếu giao việc bằng tay. File có nhiều phiếu thì dùng <b>Nhập nhiều phiếu từ Excel</b>.',
    buoc: [
      'Điền phần đầu phiếu: KH lệnh, ngày lập, tiến độ hoàn thành, mức ưu tiên…',
      'Mỗi chi tiết một dòng công việc: tên sản phẩm, chi tiết, SL… Bấm <b>+ Thêm dòng</b> để thêm dòng.',
      'Bấm ô <b>Nguyên công</b> để tick các nguyên công theo thứ tự làm, ghi phút định mức; bấm <b>+ Giao cho người làm</b> để giao đích danh (không bắt buộc).',
      'Bấm <b>Tạo phiếu</b>. App tự đánh số phiếu dạng GV-YYMM-NNNN.',
    ],
    luu: [
      '<b>Lấy từ Excel</b> điền nhanh các dòng từ file; <b>File mẫu</b> để xem cách ghi.',
      'Nguyên công để trống người làm thì ai cũng báo ca được.',
    ],
  }),
  'phieu-nhap': () => ({
    mo: 'Nhập nhiều phiếu giao việc từ một file Excel.',
    buoc: [
      'Bấm <b>File mẫu</b> để xem cách ghi. Mỗi hàng là một dòng công việc; các hàng cùng Phiếu số gộp thành một phiếu.',
      'Chọn file. App hiện từng phiếu để kiểm tra; phiếu lỗi tô đỏ kèm số hàng.',
      'Nguyên công chưa có trong danh mục: dùng tên gợi ý nếu gõ sai, hoặc <b>Thêm tất cả vào danh mục</b> nếu là nguyên công mới.',
      'Bấm <b>Tạo … phiếu</b>. Chỉ lúc này dữ liệu mới được lưu.',
    ],
    luu: [
      'Dùng được file đang có của xí nghiệp: app nhận cột theo tên tiêu đề, không cần đúng thứ tự.',
      'Cột Người làm (không bắt buộc): mã NV theo thứ tự nguyên công, cách nhau bằng dấu chấm phẩy; nhiều người thì cách nhau dấu phẩy, số lượng sau dấu hai chấm. Ví dụ "CN01; CN02:6, CN03:4".',
      'KH lệnh đã có phiếu thì có cảnh báo để tránh nhập trùng.',
    ],
  }),
  'phieu-ct': () => ({
    mo: 'Từng dòng công việc của phiếu; mỗi nguyên công có OK, NG, chờ duyệt, còn lại và người làm.',
    buoc: [
      '<b>Phân việc</b>: giao từng nguyên công cho một hoặc nhiều người, mỗi người một phần số lượng.',
      '<b>+ Nguyên công</b>: bổ sung nguyên công cho dòng.',
      '<b>In cho người làm</b>: in phiếu việc của phiếu này cho những người được giao.',
      ...(laQD() ? ['Khi cần: <b>Sửa thông tin phiếu</b>, <b>+ Thêm dòng</b>, <b>Sửa SL giao</b>, <b>Đóng dòng</b>, <b>Đóng phiếu</b>.'] : []),
    ],
    luu: [
      'Nguyên công đã giao cho ai thì chỉ người đó báo ca được; muốn người khác làm thay thì Phân việc lại trước.',
      'Hoàn tất = đã đủ số, công nhân vẫn chọn được. Đóng = dừng hẳn, công nhân không chọn được nữa. Chỉ quản trị mở lại được phiếu đã đóng.',
    ],
  }),
  'bao-cao': () => ({
    mo: 'Các báo cáo lấy thẳng từ báo ca và phiếu giao việc. Chỉ tính báo ca đã duyệt, trừ Báo cáo ngày và Phiếu báo ca tháng (có ghi rõ dòng chưa duyệt).',
    buoc: [
      'Chọn báo cáo cần xem.',
      'Đặt bộ lọc ở đầu báo cáo (tháng, ngày, nhóm, tổ…); app nhớ bộ lọc khi chuyển qua lại giữa các báo cáo.',
      'Bấm vào một hàng để xem chi tiết tạo nên con số; <b>Tải Excel</b> để tải đúng số liệu đang xem.',
    ],
    luu: ['Máy tính: bấm tiêu đề cột để sắp xếp. Điện thoại: mỗi dòng hiện thành một thẻ.'],
  }),
  'bc-phieu-thang': () => laDuyet() ? {
    mo: 'Phiếu báo ca tháng theo mẫu BM-TL02 của từng người, cả nhóm, tổ, hoặc chỉ các dòng làm trên một máy.',
    buoc: [
      'Chọn tháng; chọn một công nhân, hoặc để "Tất cả" kèm nhóm, tổ để in cả nhóm. Ô Máy để chỉ lấy dòng làm trên một máy.',
      'Bấm vào một dòng để mở báo ca ngày đó.',
      '<b>Xem mẫu in</b>: xem phiếu đúng mẫu, mỗi người một trang A4 ngang. <b>In</b>: in luôn.',
    ],
    luu: ['Dòng chưa duyệt được in kèm chữ "Chưa duyệt". Các ô tổng công, hệ số năng suất, chữ ký để trống để ghi tay như mẫu giấy.'],
  } : {
    mo: 'Các dòng báo ca của bạn trong tháng.',
    buoc: [
      'Chọn tháng; muốn xem riêng một máy thì chọn ở ô Máy.',
      'Bấm vào một dòng để mở báo ca ngày đó.',
      '<b>Xem mẫu in</b>: xem phiếu đúng mẫu BM-TL02. <b>In</b>: in luôn, khổ A4 ngang.',
    ],
    luu: ['Dòng chưa duyệt được in kèm chữ "Chưa duyệt".'],
  },
  'bc-tong-hop-cn': () => ({
    mo: 'Mỗi người một dòng: ngày báo ca, giờ công, giờ máy, OK, NG, dừng/chờ. Căn cứ tính lương.',
    buoc: [
      'Chọn tháng, nhóm, tổ.',
      'Bấm một người để xem từng lần báo ca tạo nên con số.',
      'Dòng cảnh báo tách số báo ca chưa duyệt thành chờ duyệt, nháp, bị trả lại; bấm từng số để xem đúng các báo ca đó.',
    ],
    luu: ['Chỉ tính báo ca đã duyệt. <b>Tải Excel</b> để gửi kế toán.'],
  }),
  'bc-kiem-tra': () => ({
    mo: 'Những việc phải xong trước khi chốt tháng: ngày chưa báo ca, báo ca chưa duyệt, yêu cầu sửa còn chờ.',
    buoc: [
      'Chọn tháng.',
      'Xử lý hết từng mục: nhắc công nhân báo ca hoặc nhập hộ; duyệt hoặc trả lại báo ca; xử lý yêu cầu sửa.',
      'Khi sạch hết, vào <b>Quản trị › Chốt kỳ</b> để chốt tháng.',
    ],
    luu: [],
  }),
  'bc-ngay': () => ({
    mo: 'Ai đã báo, ai chưa báo; OK, NG theo ca; NG và dừng máy trong ngày.',
    buoc: [
      'Chọn ngày (nút nhanh <b>Hôm nay</b>, <b>Hôm qua</b>) và nhóm.',
      'Xem mục Chưa báo ca để nhắc người còn thiếu.',
      'Bấm <b>Xem toàn bộ chi tiết trong ngày</b> để xem từng dòng báo ca.',
    ],
    luu: ['Báo cáo này tính cả báo ca chưa duyệt.'],
  }),
  'bc-tien-do': () => ({
    mo: 'Toàn bộ việc đang mở: SL giao, đã làm, còn lại theo từng nguyên công; quá hạn tô đỏ, lên đầu.',
    buoc: [
      'Gõ vào ô Tìm (không cần dấu) hoặc tick <b>Chỉ việc quá hạn hoặc còn ≤ 7 ngày</b>.',
      'Bấm một hàng để xem từng lần báo ca của việc đó.',
      ...(laQD() ? ['Đóng dòng: bấm <b>Đóng</b> ở từng hàng, hoặc tick nhiều hàng rồi bấm <b>Đóng … dòng đã chọn</b>. App hỏi lại trước khi đóng.'] : []),
    ],
    luu: ['Dòng đã đóng mở lại được trong màn hình phiếu.'],
  }),
  'bc-giao-viec': () => ({
    mo: 'Nguyên công đã giao cho ai, mỗi người đã làm bao nhiêu, còn thiếu bao nhiêu.',
    buoc: [
      'Ô <b>Xem theo</b>: Từng việc, Từng người, hoặc Việc chưa giao người.',
      'Bấm một hàng để xem từng lần báo ca; ở Việc chưa giao người, bấm hàng để mở Phân việc và giao ngay.',
      '<b>In phiếu việc</b>: chọn ngày, ca, tổ để in phiếu việc cá nhân cho công nhân.',
    ],
    luu: [
      'Thiếu = giao − OK − NG đã duyệt. Mặc định chỉ hiện việc còn thiếu.',
      'Người đã báo ca trước khi bị đổi phân việc hiện với ghi chú "Làm ngoài phân việc".',
    ],
  }),
  'bc-ng': () => ({
    mo: 'NG theo nguyên nhân lỗi, chi tiết, nguyên công, máy, người; NG chưa giao bù.',
    buoc: [
      'Chọn kỳ; ô <b>Gộp theo</b> chọn cách nhóm số liệu.',
      'Ô <b>Chỉ xem lỗi</b> lọc riêng một nguyên nhân, ví dụ xem "Sai kích thước" hay xảy ra ở máy nào.',
      'Bấm một hàng để xem từng lần báo ca có NG.',
    ],
    luu: ['Tạo phiếu bù cho NG ở màn hình <b>Phiếu giao việc</b>.'],
  }),
  'bc-may': () => ({
    mo: 'Giờ chạy, giờ dừng và tỷ lệ sử dụng của từng máy.',
    buoc: ['Chọn tháng hoặc khoảng ngày.', 'Bấm một máy để xem ai chạy, ngày nào, bao nhiêu phút.'],
    luu: [],
  }),
  'bc-dung': () => ({
    mo: 'Thời gian mất vì dừng máy, chờ việc theo từng lý do, xếp từ nhiều đến ít.',
    buoc: ['Chọn kỳ.', 'Bấm một lý do để xem từng lần dừng: máy nào, ai báo, ngày nào.'],
    luu: [],
  }),
  'bc-nhom': () => ({
    mo: 'Giờ công, giờ máy, OK, NG của từng nhóm hoặc tổ, so với kỳ trước.',
    buoc: ['Chọn kỳ; ô <b>Gộp theo</b> chọn Nhóm hoặc Tổ.', 'Bấm một hàng để xem chi tiết.'],
    luu: [],
  }),
  'bc-nguyen-cong': () => ({
    mo: 'Số phút máy thực tế cho một sản phẩm theo chi tiết và nguyên công, làm căn cứ đặt định mức.',
    buoc: ['Chọn kỳ; ô <b>Gộp theo</b> chọn cách nhóm.', 'Bấm một hàng để xem từng lần báo ca tạo nên số phút.'],
    luu: [],
  }),
  'bc-tra-cuu': () => ({
    mo: 'Chi tiết, sản phẩm này ai làm, máy nào, ngày nào, bao nhiêu.',
    buoc: ['Gõ tên sản phẩm, chi tiết, KH lệnh hoặc số phiếu (không cần dấu).', 'Bấm một dòng để mở báo ca đó.'],
    luu: [],
  }),
  'qt-cau-hinh': () => ({
    mo: 'Các ngưỡng app dùng để kiểm tra báo ca.',
    buoc: ['Sửa số ở ô cần đổi.', 'Bấm <b>Lưu cấu hình</b>.'],
    luu: ['Đổi là áp dụng ngay cho mọi người.'],
  }),
  'qt-nhan-vien': () => ({
    mo: 'Tài khoản nhân viên: mã NV, họ tên, nhóm, tổ, hệ số, vai trò, đang làm hay đã nghỉ.',
    buoc: [
      'Thêm từng người: <b>+ Nhân viên</b>, ghi mã NV, họ tên, vai trò. Mật khẩu ban đầu điền sẵn 11111111 (sửa được).',
      'Thêm cả danh sách: <b>Nhập từ Excel</b>, chọn file danh sách (mật khẩu ban đầu chung điền sẵn 11111111). Mã đã có thì cập nhật, mã mới thì tạo tài khoản.',
      'Quên mật khẩu: bấm <b>Đặt lại MK</b> ở người đó.',
    ],
    luu: [
      'Người nghỉ việc: chọn "Đã nghỉ" để khóa đăng nhập; dữ liệu cũ giữ nguyên.',
      'Lần đầu đăng nhập nhân viên phải đổi mật khẩu. Nhắc người mới đăng nhập sớm: tài khoản còn nhãn <b>Chưa đổi MK</b> vẫn dùng mật khẩu mặc định, ai biết mã NV cũng vào được.',
    ],
  }),
  'qt-nhom': () => ({
    mo: 'Nhóm theo cột "Làm lương"; tổ thuộc nhóm.',
    buoc: ['Thêm, sửa tên nhóm.', 'Gán nhân viên vào nhóm ở tab Nhân viên.'],
    luu: ['Đổi nhóm, tổ, hệ số có hiệu lực từ hôm nay; phiếu tháng cũ vẫn in theo giá trị cũ.'],
  }),
  'qt-to': () => ({
    mo: 'Các tổ, mỗi tổ thuộc một nhóm.',
    buoc: ['Thêm, sửa tổ và chọn nhóm của tổ.', 'Gán nhân viên vào tổ ở tab Nhân viên.'],
    luu: ['Đổi tổ có hiệu lực từ hôm nay; phiếu tháng cũ vẫn in theo giá trị cũ.'],
  }),
  'qt-may': () => ({
    mo: 'Danh mục máy: mã máy, tên máy, nhóm máy, đang dùng hay ngừng.',
    buoc: ['Thêm máy mới hoặc sửa thông tin máy.', 'Máy không dùng nữa thì chọn ngừng dùng.'],
    luu: ['Máy ngừng không hiện khi chọn trong báo ca; số liệu cũ giữ nguyên.'],
  }),
  'qt-ca': () => ({
    mo: 'Các ca làm việc: tên ca, giờ bắt đầu, giờ kết thúc.',
    buoc: ['Thêm hoặc sửa ca.'],
    luu: ['Độ dài ca là giờ công mặc định khi báo ca.'],
  }),
  'qt-nguyen-cong': () => ({
    mo: 'Danh mục nguyên công dùng khi lập phiếu và báo ca.',
    buoc: ['Thêm, sửa tên và thứ tự hiển thị.', 'Mục không dùng nữa thì chọn ngừng dùng.'],
    luu: ['Không xóa được mục đã dùng; chọn "Ngừng dùng" thay vì xóa.'],
  }),
  'qt-loi': () => ({
    mo: 'Danh mục nguyên nhân lỗi khi ghi NG.',
    buoc: ['Thêm, sửa tên và thứ tự hiển thị.', 'Mục không dùng nữa thì chọn ngừng dùng.'],
    luu: ['Không xóa được mục đã dùng; chọn "Ngừng dùng" thay vì xóa.'],
  }),
  'qt-ly-do': () => ({
    mo: 'Danh mục lý do dừng máy, chờ việc.',
    buoc: ['Thêm, sửa tên và thứ tự hiển thị.', 'Mục không dùng nữa thì chọn ngừng dùng.'],
    luu: ['Không xóa được mục đã dùng; chọn "Ngừng dùng" thay vì xóa.'],
  }),
  'qt-chot-ky': () => ({
    mo: 'Chốt tháng để khóa số liệu sau khi đã duyệt hết.',
    buoc: [
      'Mở báo cáo <b>Kiểm tra trước chốt kỳ</b>, xử lý hết báo ca chờ duyệt, nháp, bị trả lại, yêu cầu sửa còn chờ.',
      'Chọn tháng rồi bấm <b>Chốt tháng</b>.',
      'Cần sửa số tháng đã chốt: bấm <b>Mở khóa</b> (ghi lý do), sửa xong chốt lại.',
    ],
    luu: ['Tháng đã chốt thì không ai sửa được số liệu.'],
  }),
  'qt-nhat-ky': () => ({
    mo: 'Ai đã sửa số liệu gì, khi nào, lý do.',
    buoc: ['Bấm một dòng để xem các trường đã đổi (trước và sau).'],
    luu: [],
  }),
  'qt-loi-app': () => ({
    mo: 'Lỗi app tự ghi khi màn hình của người dùng gặp sự cố. Số trên mục Quản trị là số lỗi mới.',
    buoc: ['Xem lỗi nào lặp nhiều, ở màn hình nào.', 'Gửi nội dung lỗi cho người phát triển để sửa.'],
    luu: [],
  }),
  'tai-khoan': () => ({
    mo: 'Thông tin đăng nhập của bạn.',
    buoc: ['<b>Đổi mật khẩu</b>: công nhân tối thiểu 6 ký tự; trưởng ca, quản đốc, quản trị tối thiểu 8 ký tự có cả chữ và số. Không dùng mật khẩu dễ đoán (11111111, 123456…), không chứa mã nhân viên hay họ tên.', '<b>Đăng xuất</b> khi dùng máy chung.'],
    luu: ['App tự đăng xuất sau 30 phút không thao tác.', 'Quên mật khẩu: báo quản trị đặt lại.'],
  }),
};
// HTML nút "Hướng dẫn" của một màn hình; '' nếu chưa có
function hd(khoa) {
  const f = HD[khoa]; if (!f) return '';
  const { mo, buoc = [], luu = [] } = f();
  return huongDan(`<p>${mo}</p>${buoc.length ? `<ol>${buoc.map((x) => `<li>${x}</li>`).join('')}</ol>` : ''}${luu.length ? `<p class="hd-t">Lưu ý</p><ul>${luu.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`);
}
// Khóa hướng dẫn theo đường dẫn (các màn hình còn lại tự gắn hd() ngay khi vẽ)
function khoaHD(p) {
  const [a, b] = p, so = /^\d+$/.test(b || '');
  if (a === 'bao-ca') return !b ? 'bao-ca' : b === 'moi' ? 'bao-ca-moi' : so ? 'bao-ca-ct' : '';
  if (a === 'phieu') return !b ? 'phieu' : so ? 'phieu-ct' : '';
  if (a === 'duyet' || a === 'tai-khoan') return b ? '' : a;
  if (a === 'quan-tri') return 'qt-' + (b || 'cau-hinh');
  return '';
}
