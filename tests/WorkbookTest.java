package fi.virta.kulut;

import java.io.ByteArrayOutputStream;
import java.util.Arrays;
import java.util.Base64;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

public final class WorkbookTest {
    private static void reject(String name, String b64) {
        try {
            new ExcelSave.Workbook(name, b64);
            throw new AssertionError("Accepted invalid export " + name + " length " + b64.length());
        } catch (IllegalArgumentException expected) {}
    }

    public static void main(String[] args) throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(output)) {
            zip.putNextEntry(new ZipEntry("xl/workbook.xml"));
            zip.write("<workbook/>".getBytes("UTF-8"));
            zip.closeEntry();
        }
        byte[] zip = output.toByteArray();
        String name = "Virta-Kesäkuu 2027.xlsx";
        String base64 = Base64.getEncoder().encodeToString(zip);
        ExcelSave.Workbook book = new ExcelSave.Workbook(name, base64);
        assert name.equals(book.name);
        assert Arrays.equals(zip, book.bytes);
        System.out.println("OK: ZIP bytes and Finnish filename");
        for (String invalid : new String[] {
                "../Virta-1.xlsx", "Virta-../2.xlsx", "Virta-3.xlsx.exe", "Virta-<1>.xlsx",
                "Virta-.xlsx", "Virta-1.xlsx\n", "Virta-1\u202e2.xlsx", "Virta-" + new String(new char[81]).replace('\0','x') + ".xlsx"
            }) reject(invalid, base64);
        System.out.println("OK: 8 bad filenames rejected");
        for (String invalid : new String[] {"", "UEsDBA==", "!", "UklGRg=="}) reject(name, invalid);
        byte[] bad = zip.clone();
        bad[3] = 5;
        reject(name, Base64.getEncoder().encodeToString(bad));
        System.out.println("OK: 5 malformed payloads rejected");
        if (args.length > 0) {
            String fromJs = new java.io.BufferedReader(new java.io.InputStreamReader(System.in)).readLine();
            byte[] result = new ExcelSave.Workbook("Virta-2026-12.xlsx", fromJs).bytes;
            assert Base64.getEncoder().encodeToString(result).equals(fromJs);
            java.util.Set<String> files = new java.util.HashSet<>();
            try (java.util.zip.ZipInputStream reader = new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(result))) {
                ZipEntry entry;
                while ((entry = reader.getNextEntry()) != null) files.add(entry.getName());
            }
            assert files.contains("xl/workbook.xml");
            assert files.contains("xl/worksheets/sheet1.xml");
            assert files.contains("xl/worksheets/sheet2.xml");
            System.out.println("OK: Virta JS XLSX, " + result.length + " bytes; both worksheets intact");
        }
        int limit = 8 * 1024 * 1024;
        String valid = Base64.getEncoder().encodeToString(Arrays.copyOf(zip, limit));
        assert new ExcelSave.Workbook(name, valid).bytes.length == limit;
        reject(name, Base64.getEncoder().encodeToString(Arrays.copyOf(zip, limit+1)));
        reject(name, Base64.getEncoder().encodeToString(Arrays.copyOf(zip, limit+2)));
        System.out.println("OK: 8 MiB accepted; 8 MiB + 1 and + 2 rejected");
    }
}
